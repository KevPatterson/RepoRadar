import "server-only";
import {z} from "zod";
import {DATA_SCHEMA_VERSION} from "@/lib/constants";
import {preferencesPath} from "@/server/data/paths";
import {readPrivateJson,upsertPrivateJson} from "@/server/storage/blob";

export type UserPreferences={
 timezone:string;
 aiSummariesEnabled:boolean;
 notifications:{inApp:boolean;discord:boolean;telegram:boolean};
};

type StoredPreferences=UserPreferences&{schemaVersion:number;updatedAt:string};

const timezoneSchema=z.string().trim().min(1).max(64).refine(value=>{
 try{
  new Intl.DateTimeFormat("en",{timeZone:value});
  return true;
 }catch{
  return false;
 }
},"Invalid timezone");

const notificationsSchema=z.object({
 inApp:z.boolean().optional(),
 discord:z.boolean().optional(),
 telegram:z.boolean().optional(),
}).strict();

export const preferencesPatchSchema=z.object({
 timezone:timezoneSchema.optional(),
 notifications:notificationsSchema.optional(),
 aiSummariesEnabled:z.boolean().optional(),
}).strict();

export const DEFAULT_PREFERENCES:UserPreferences={
 timezone:"UTC",
 aiSummariesEnabled:false,
 notifications:{inApp:true,discord:false,telegram:false},
};

function pick(doc:StoredPreferences|UserPreferences):UserPreferences{
 return {
  timezone:doc.timezone,
  aiSummariesEnabled:Boolean(doc.aiSummariesEnabled),
  notifications:{
   inApp:doc.notifications?.inApp??true,
   discord:doc.notifications?.discord??false,
   telegram:doc.notifications?.telegram??false,
  },
 };
}

function merge(current:UserPreferences,patch:z.infer<typeof preferencesPatchSchema>):UserPreferences{
 return {
  timezone:patch.timezone??current.timezone,
  aiSummariesEnabled:patch.aiSummariesEnabled??current.aiSummariesEnabled,
  notifications:{
   ...current.notifications,
   ...(patch.notifications??{}),
  },
 };
}

export async function getUserPreferences(userId:string):Promise<UserPreferences>{
 const doc=await readPrivateJson<StoredPreferences>(preferencesPath(userId));
 return doc?pick(doc):pick(DEFAULT_PREFERENCES);
}

export async function updateUserPreferences(userId:string,raw:unknown):Promise<UserPreferences>{
 const patch=preferencesPatchSchema.parse(raw);
 const now=new Date().toISOString();
 const doc=await upsertPrivateJson<StoredPreferences>(
  preferencesPath(userId),
  ()=>({...merge(DEFAULT_PREFERENCES,patch),schemaVersion:DATA_SCHEMA_VERSION,updatedAt:now}),
  current=>({...current,...merge(pick(current),patch),schemaVersion:DATA_SCHEMA_VERSION,updatedAt:now}),
 );
 return pick(doc);
}
