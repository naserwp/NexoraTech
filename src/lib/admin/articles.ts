import "server-only";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ArticleState, ArticleValues } from "@/data/article-admin";

const slug=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const text=(f:FormData,k:keyof ArticleValues)=>String(f.get(k)??"").trim();
export type { ArticleState, ArticleValues } from "@/data/article-admin";
export function validArticleId(value:string){return uuid.test(value)}
export function validateArticle(f:FormData){
  const values={title:text(f,"title"),slug:text(f,"slug").toLowerCase(),excerpt:text(f,"excerpt"),body:text(f,"body"),category:text(f,"category"),topics:text(f,"topics"),featuredMediaId:text(f,"featuredMediaId"),imageAltText:text(f,"imageAltText"),imageCaption:text(f,"imageCaption"),imageAttribution:text(f,"imageAttribution"),seoTitle:text(f,"seoTitle"),seoDescription:text(f,"seoDescription"),canonicalUrl:text(f,"canonicalUrl"),openGraphTitle:text(f,"openGraphTitle"),openGraphDescription:text(f,"openGraphDescription"),twitterTitle:text(f,"twitterTitle"),twitterDescription:text(f,"twitterDescription"),structuredDataType:(text(f,"structuredDataType")||"Article") as ArticleValues["structuredDataType"]};
  const e:ArticleState["fieldErrors"]={};
  for(const [k,max] of [["title",180],["excerpt",500],["body",50000],["category",120]] as const){if(!values[k])e[k]="Required.";else if(values[k].length>max)e[k]=`Maximum ${max} characters.`}
  if(!slug.test(values.slug)||values.slug.length>180)e.slug="Use a lowercase URL slug.";
  if(values.featuredMediaId&&!uuid.test(values.featuredMediaId))e.featuredMediaId="Select a valid media asset.";
  if(values.featuredMediaId&&!values.imageAltText)e.imageAltText="Alt text is required with featured media.";
  if(values.seoTitle.length>70)e.seoTitle="Maximum 70 characters."; if(values.seoDescription.length>170)e.seoDescription="Maximum 170 characters.";
  if(values.canonicalUrl&&(!values.canonicalUrl.startsWith("https://")||values.canonicalUrl.length>2048))e.canonicalUrl="Use a valid HTTPS URL.";
  if(!["Article","NewsArticle"].includes(values.structuredDataType))e.structuredDataType="Select a valid type.";
  if(Object.keys(e).length)return {ok:false as const,state:{status:"error" as const,message:"Review the highlighted fields.",fieldErrors:e}};
  const topics=values.topics.split(/\r?\n|,/).map(v=>v.trim()).filter(Boolean).slice(0,20);
  const words=values.body.split(/\s+/).filter(Boolean).length;
  return {ok:true as const,values,payload:{title:values.title,slug:values.slug,excerpt:values.excerpt,body:values.body,category:values.category,topics,featured_media_id:values.featuredMediaId||null,image_alt_text:values.imageAltText||null,image_caption:values.imageCaption||null,image_attribution:values.imageAttribution||null,seo_title:values.seoTitle||null,seo_description:values.seoDescription||null,canonical_url:values.canonicalUrl||null,open_graph_title:values.openGraphTitle||null,open_graph_description:values.openGraphDescription||null,twitter_title:values.twitterTitle||null,twitter_description:values.twitterDescription||null,structured_data_type:values.structuredDataType,reading_time_minutes:Math.max(1,Math.ceil(words/220))}};
}
export async function listAdminArticles(search="",status="") { const db=await createServerSupabaseClient(); if(!db)return {data:[],unavailable:true}; let q=db.from("articles").select("id,title,slug,category,publication_status,published_at,updated_at").order("updated_at",{ascending:false}); if(status)q=q.eq("publication_status",status); const {data,error}=await q; const s=search.toLowerCase(); return {data:(data??[]).filter(x=>!s||[x.title,x.slug,x.category].some(v=>v.toLowerCase().includes(s))),unavailable:Boolean(error)}; }
export async function getAdminArticle(id:string){if(!validArticleId(id))return null;const db=await createServerSupabaseClient();if(!db)return null;return (await db.from("articles").select("*").eq("id",id).maybeSingle()).data;}
export async function listPublishedMedia(){const db=await createServerSupabaseClient();if(!db)return[];return (await db.from("media_assets").select("id,alt_text,storage_path").eq("visibility","public").eq("publication_status","published").order("created_at",{ascending:false})).data??[];}
