import { describe, expect, it } from "vitest";
import { parseManifest } from "./manifest";

const url = "https://github.com/owner/repo/blob/main/";

describe("manifest dependency parsing", () => {
  it("parses package.json runtime, dev and optional dependencies", () => {
    const rows = parseManifest(
      "package.json",
      JSON.stringify({
        dependencies: { react: "^19.0.0" },
        devDependencies: { vitest: "^4.0.0" },
        optionalDependencies: { fsevents: "2.3.3" },
      }),
      url,
    );
    expect(rows).toEqual([
      { name: "react", version: "^19.0.0", kind: "runtime", manifest: "package.json", sourceUrl: url },
      { name: "vitest", version: "^4.0.0", kind: "development", manifest: "package.json", sourceUrl: url },
      { name: "fsevents", version: "2.3.3", kind: "runtime", manifest: "package.json", sourceUrl: url },
    ]);
  });

  it("returns an empty list for malformed package.json", () => {
    expect(parseManifest("package.json", "{invalid", url)).toEqual([]);
  });

  it("parses requirements.txt with extras, markers, comments and continuations", () => {
    const text = [
      "# comentario",
      "requests[security]>=2.31.0 ; python_version >= '3.9'",
      "flask==3.0.0  # fijada",
      "numpy==1.26.0 \\",
      "  --hash=sha256:abc",
      "-r other.txt",
    ].join("\n");
    const rows = parseManifest("requirements.txt", text, url);
    expect(rows.map((row) => `${row.name}${row.version}`)).toEqual([
      "requests>=2.31.0",
      "flask==3.0.0",
      "numpy==1.26.0",
    ]);
  });

  it("parses pyproject dependencies in single and multi-line arrays", () => {
    const text = [
      "[project]",
      'name = "demo"',
      'dependencies = ["fastapi>=0.110", "pydantic==2.6"]',
      "[project.optional-dependencies]",
      'test = ["pytest>=8"]',
      "[tool.poetry.group.dev.dependencies]",
      'ruff = "^0.5.0"',
    ].join("\n");
    const rows = parseManifest("pyproject.toml", text, url);
    expect(rows.find((row) => row.name === "fastapi")?.kind).toBe("runtime");
    expect(rows.find((row) => row.name === "pydantic")?.version).toBe("==2.6");
    expect(rows.find((row) => row.name === "pytest")?.version).toBe(">=8");
    expect(rows.find((row) => row.name === "ruff")?.kind).toBe("development");
  });

  it("parses go.mod require blocks and single-line requires", () => {
    const text = [
      "module example.com/demo",
      "require (",
      "  github.com/gin-gonic/gin v1.10.0 // indirect",
      "  golang.org/x/sys v0.20.0",
      ")",
      "require github.com/pkg/errors v0.9.1",
      "replace example.com/a => example.com/b v1.0.0",
    ].join("\n");
    const rows = parseManifest("go.mod", text, url);
    expect(rows.map((row) => `${row.name}@${row.version}`)).toEqual([
      "github.com/gin-gonic/gin@v1.10.0",
      "golang.org/x/sys@v0.20.0",
      "github.com/pkg/errors@v0.9.1",
    ]);
  });

  it("parses Cargo.toml inline tables, workspace deps and dev dependencies", () => {
    const text = [
      "[dependencies]",
      'serde = { version = "1.0", features = ["derive"] }',
      'tokio = { workspace = true }',
      'anyhow = "1.0"',
      "[dev-dependencies]",
      'proptest = "1.5"',
      "[dependencies.thiserror]",
      'version = "2.0"',
    ].join("\n");
    const rows = parseManifest("Cargo.toml", text, url);
    expect(rows.find((row) => row.name === "serde")?.version).toBe("1.0");
    expect(rows.find((row) => row.name === "tokio")?.version).toBe("workspace");
    expect(rows.find((row) => row.name === "proptest")?.kind).toBe("development");
    expect(rows.find((row) => row.name === "thiserror")?.version).toBe("2.0");
  });

  it("resolves pom.xml properties and classifies test scope", () => {
    const text = [
      "<project><properties><spring.version>6.1.0</spring.version></properties><dependencies>",
      "<dependency><groupId>org.springframework</groupId><artifactId>spring-core</artifactId><version>${spring.version}</version></dependency>",
      "<dependency><groupId>org.junit</groupId><artifactId>junit</artifactId><version>5.10.0</version><scope>test</scope></dependency>",
      "</dependencies></project>",
    ].join("");
    const rows = parseManifest("pom.xml", text, url);
    expect(rows).toEqual([
      { name: "org.springframework:spring-core", version: "6.1.0", kind: "runtime", manifest: "pom.xml", sourceUrl: url },
      { name: "org.junit:junit", version: "5.10.0", kind: "development", manifest: "pom.xml", sourceUrl: url },
    ]);
  });
});
