import "server-only";
import {GitHubApiError} from "@/server/github/http";
export function jsonError(error:unknown){
 if(error instanceof GitHubApiError){const status=error.code==="unauthorized"?401:error.code==="forbidden"?403:error.code==="not_found"?404:error.code==="rate_limited"?429:502;return Response.json({error:error.code},{status,headers:{"Cache-Control":"no-store"}});}
 if(error instanceof Error){const code=error.message;if(code==="UNAUTHENTICATED"||code==="GITHUB_NOT_CONNECTED"||code==="GITHUB_REAUTH_REQUIRED")return Response.json({error:code.toLowerCase()},{status:401});if(code==="INVALID_ORIGIN")return Response.json({error:"invalid_origin"},{status:403});if(code==="REPOSITORY_NOT_FOUND"||code==="COLLECTION_NOT_FOUND"||code==="PROFILE_NOT_FOUND")return Response.json({error:"not_found"},{status:404});if(code==="COLLECTION_REPOSITORY_NOT_OWNED"||code==="PUBLIC_COLLECTION_CONTAINS_PRIVATE_REPOSITORY"||code==="PRIVATE_REPOSITORY_CANNOT_BE_PUBLISHED")return Response.json({error:code.toLowerCase()},{status:400});}
 return Response.json({error:"request_failed"},{status:500,headers:{"Cache-Control":"no-store"}});
}
