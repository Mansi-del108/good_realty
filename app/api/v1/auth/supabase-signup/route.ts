import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
const schema=z.object({email:z.string().email().max(254),password:z.string().min(10).max(128),name:z.string().trim().min(2).max(100),phone:z.string().regex(/^[6-9]\d{9}$/)});
export async function POST(request:NextRequest){
 const body=await request.json().catch(()=>null);
 const parsed=schema.safeParse(body);
 if(!parsed.success)return NextResponse.json({code:"VALIDATION_ERROR",message:"Check the signup fields."},{status:400});
 try{
  const client=createSupabaseServerClient();
  const {data,error}=await client.auth.signUp({email:parsed.data.email,password:parsed.data.password,options:{data:{name:parsed.data.name,phone:parsed.data.phone}}});
  if(error)return NextResponse.json({code:"AUTH_ERROR",message:error.message},{status:400});
  return NextResponse.json({code:"OK",data:{userId:data.user?.id??null,emailConfirmationRequired:!data.session}},{status:201});
 }catch{return NextResponse.json({code:"SUPABASE_NOT_CONFIGURED",message:"Supabase signup is unavailable."},{status:503});}
}
