import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
export async function GET() {
 try {
  const client=createSupabaseServerClient();
  const response=await fetch(process.env.SUPABASE_URL + "/auth/v1/health", {
   headers:{ apikey: process.env.SUPABASE_PUBLISHABLE_KEY! }, cache:"no-store",
   signal:AbortSignal.timeout(5000)
  });
  return NextResponse.json({ configured:true, reachable:response.ok, status:response.status }, { status:response.ok?200:503 });
 } catch {
  return NextResponse.json({ configured:false, reachable:false, message:"Supabase is not reachable or configuration is missing." }, {status:503});
 }
}
