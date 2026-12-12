import { notFound } from 'next/navigation';
import { ArrowLeft, Download } from 'lucide-react';
import Header from '../header';
import { read } from '../data';
import { groups, type Group, plain, external, contactLine } from '../types';

export async function generateMetadata() {
  const data=await read();
  return {title:data.profile.name+' | Resume',alternates:{canonical:'/resume'},description:plain(data.resume.summary.text)};
}
export default async function Resume() {
  const data=await read();
  if(!data.site.sections.resume.enabled)notFound();
  const {resume:r,profile}=data;
  return <><Header data={data}/><main className="wrap band detail cv">
    <div className="section-head"><a href="/#resume" className="resume-link"><ArrowLeft size={18}/>Portfolio</a>
      <a className="pill primary" href="/resume.pdf" download><Download size={17}/>Download PDF</a></div>
    <h1>{r.summary.name||profile.fullName||profile.name}<span>.</span></h1>
    <p className="meta">{contactLine(data)}</p><p className="dek">{plain(r.summary.text)}</p>
    {(Object.keys(groups) as Group[]).map(k=>r[k]?.length?<section className="prose" key={k}>
      <h2>{groups[k]}<span>.</span></h2>
      {r[k].map((e,i)=><details open key={i}>
        <summary><span><small>{e.period}</small>{e.title}</span><span className="expand">+</span></summary>
        <p><strong>{e.organization||e.institution}</strong></p>
        {e.description && <p>{plain(e.description)}</p>}
        {e.bullets && <ul>{e.bullets.map((b,j)=><li key={j}>{b}</li>)}</ul>}
        {external(e.publicationUrl)&&<a className="resume-link" href={e.publicationUrl}>{e.publicationTitle||'Publication'}</a>}
      </details>)}
    </section>:null)}
    {r.areasOfInterest?.description && <section className="prose"><h2>{r.areasOfInterest.title}</h2><p>{plain(r.areasOfInterest.description)}</p></section>}
  </main></>;
}
