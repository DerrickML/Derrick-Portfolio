import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import { ArrowLeft } from 'lucide-react';
import { origin, read } from '../../data';
import { cover, image, portrait, projectPath, segment } from '../../types';
import Header from '../../header';
import { ProjectDetails } from '../../home';

type Props={params:Promise<{section:string;slug:string}>};
async function detail({params}:Props) {
  const {section,slug}=await params;
  if(!['projects','insights'].includes(section))notFound();
  const data=await read();
  if (!data.site.sections[section]?.enabled)notFound();
  const path='/'+section+'/'+segment(slug);
  const project=section==='projects'?data.projects.find(p=>projectPath(p)===path):undefined;
  const article=section==='insights'?data.site.insights.find(a=>a.published && a.slug===slug):undefined;
  if(!project && !article)notFound();
  const title=(project||article)!.title;
  const description=project?.description||article?.summary||'';
  const art=project && (project.image || ['proj-001','proj-002'].includes(project.id)) ? cover(project):image(article?.image);
  const share=art || image(data.site.design.shareImage) || portrait(data);
  return {data,project,article,title,description,path,art,share,section};
}
export async function generateMetadata(props:Props) {
  const {title,description,path,share,data}=await detail(props);
  return {title:title+' | '+data.profile.name,description,alternates:{canonical:path},
    openGraph:{title,description,url:path,type:'article',images:[share]},twitter:{card:'summary_large_image',title,description,images:[share]}};
}
export default async function Detail(props:Props) {
  const {data,project,article,title,description,art,share,path,section}=await detail(props);
  const schema={'@context':'https://schema.org','@type':article?'Article':'CreativeWork',name:title,headline:title,
    description,url:origin+path,image:new URL(share,origin).href,datePublished:article?.date,author:{'@type':'Person',name:data.profile.name}};
  return <><Header data={data}/><main className="wrap detail band">
    <script nonce={(await headers()).get('x-nonce')||undefined} type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,'\\u003c')}}/>
    <a className="resume-link" href={'/#'+section}><ArrowLeft size={18}/>{data.site.sections[section].title}</a>
    <p className="meta">{article?.date || [project?.category,project?.client,project?.startDate,project?.endDate||project?.status].filter(Boolean).join(' / ')}</p>
    <h1>{title}<span>.</span></h1><p className="dek">{description}</p>
    {art && <figure><img src={art} alt={title}/>{project?.id==='proj-001' && !project.image && <figcaption>Concept illustration</figcaption>}</figure>}
    {project && <ProjectDetails project={project} labels={data.site.projects}/>}
    {article && <div className="prose"><p>{article.body}</p></div>}
  </main></>;
}
