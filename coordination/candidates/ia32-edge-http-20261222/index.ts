// Candidate entrypoint, not deployed or compiled in this task.
// Install only with reviewed lockfile and explicit activation after live JWT/TLS negative tests.
import postgres from "npm:postgres@3.4.7";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";
import { createHandler } from "./edge-handler.mjs";
import { readEdgeConfig,createAdapters } from "./edge-adapters.mjs";
const config=readEdgeConfig((key: string)=>Deno.env.get(key));
const authClient=createClient(config.url,config.pub,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
const {auth,operator,worker}=createAdapters(config,postgres,authClient);
Deno.serve(createHandler({auth,operator,worker,operators:config.operators,workers:config.workers,allowedOrigins:config.allowedOrigins,expectedIssuer:config.expectedIssuer,basePath:config.basePath}));
