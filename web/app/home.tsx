'use client';
import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUpRight, CodeXml, FileText, Link2, MapPin, Plus } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { cover, display, external, image, plain, portrait, projectPath, type Portfolio, type Project } from './types';
import Header from './header';
import Contact from './contact';

function Clock({zone}:{zone:string}) {
  const [time,setTime] = useState('');
  useEffect(()=>{
    let format;
    try { format=new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',timeZoneName:'short'}); }
    catch {setTime('');return}
    const tick=()=>setTime(format.format(new Date()).replace('GMT+3',zone==='Africa/Kampala'?'EAT':'GMT+3'));
    tick();
    const interval=setInterval(tick,10000);
    return ()=>clearInterval(interval);
  },[zone]);
  return <time>{time}</time>;
}

function Logo({name}:{name:string}) {
  const key=name.toLowerCase().replace(/[^a-z0-9+]/g,'');
  const known:Record<string,string> = {html:'html5',nodejs:'nodedotjs',wordpresscms:'wordpress','cc++':'cplusplus','c++':'cplusplus',nextjs:'nextdotjs',twitter:'x',xtwitter:'x'};
  const slug=known[key]||key;
  if (slug==='linkedin') return <b className="linkedin" aria-hidden>in</b>;
  if (!'javascript nodedotjs css wordpress arduino raspberrypi html5 cplusplus php python mysql react nextdotjs typescript linux docker git mongodb express nginx github x'.split(' ').includes(slug)) return <CodeXml size={21}/>;
  return <svg aria-hidden width="21" height="21" fill="currentColor"><use href={'/art/skills.svg#'+slug}/></svg>;
}

function Intro({data,preview}:{data:Portfolio;preview:boolean}) {
  const {profile,settings,site,projects}=data;
  const {design,sections}=site;
  const [first,...last]=display(data).split(/\s+/);
  const city=design.location || plain(profile.details.find(d=>/city|location/i.test(d.label))?.value);
  const socials=[...profile.socialLinks];
  if(design.github && !socials.some(s=>s.platform.toLowerCase()==='github')) socials.unshift({platform:'GitHub',url:design.github});
  const tag=plain(profile.tagline);
  const split=tag.match(/^(.+?\b(?:engineer|developer|lead)\b)(.*)$/i);
  const reduced=useReducedMotion();
  const backdrop=image(settings.images.backgroundImage);
  return <section className="intro" aria-labelledby="name">
    <div className="wrap cover">
      <div className="lead">
        <div className="location">{city && <><MapPin size={17}/>{city}<span/></>}<Clock zone={design.timezone}/></div>
        <h1 id="name" className={first.length>8 || last.join(' ').length>8?'long':''}>{first}{!!last.length && <><br/>{last.join(' ')}</>}<span>.</span></h1>
        <p>{split?<><strong>{split[1]}</strong>{split[2]}</>:tag}</p>
        <div className="actions">
          {sections.projects.enabled && projects.length>0 && <a className="primary pill" href="#projects">View my work <ArrowDown size={18}/></a>}
          {sections.resume.enabled && <a className="resume-link" href={preview?'#resume':'/resume'}><FileText size={19}/> R&eacute;sum&eacute;</a>}
        </div>
        <div className="profiles">{socials.filter(s=>external(s.url)).map((s,i)=><a key={i} href={s.url} title={s.platform} aria-label={s.platform} target="_blank" rel="noopener noreferrer"><Logo name={s.platform}/></a>)}</div>
      </div>
      <motion.div className="art" initial={false} animate={reduced?{}:{y:[9,0]}} transition={{duration:.6,ease:'easeOut'}}>
        {backdrop && backdrop!=='/assets/img/bg.png'?<img className="paint custom" src={backdrop} alt=""/>:<img className="paint" src="/art/cobalt.webp" width={1200} height={1200} alt=""/>}
        <img className="portrait" fetchPriority="high" src={portrait(data)} alt={profile.name} width={686} height={840}/>
        <span aria-hidden className="signature">{design.signature || first+' '+(last.at(-1)?.[0]||'')+'.'}</span>
      </motion.div>
    </div>
  </section>;
}

function ProjectList({data,preview}:{data:Portfolio;preview:boolean}) {
  const [filter,setFilter]=useState('');
  const {projects,site}=data;
  const categories = [...new Set(projects.map(p=>p.category).filter(Boolean))];
  const active = categories.includes(filter)?filter:'';
  const title=site.sections.projects.title;
  return <section className="band wrap" id="projects">
    <div className="section-head">
      <h2>{title==='Projects'?'Selected work':title}<span>.</span></h2>
      {categories.length>1 && <div className="filters" role="group" aria-label="Filter projects">
        {['',...categories].map(c=><button key={c} aria-pressed={active===c} onClick={()=>setFilter(c)}>{c||site.projects.allFilterLabel}</button>)}
      </div>}
    </div>
    <div className="projects">
      {projects.filter(p=>!active || p.category===active).map((p,i)=><article key={p.id||i}>
        <div className={'visual '+(!p.image && p.id==='proj-002'?'web-preview':'')}>
          {p.image || p.id==='proj-001'?<img src={cover(p)} alt={!p.image?'Concept illustration of an irrigation sensor':p.title} loading="lazy"/>:
          p.id==='proj-002'?<div className="browser" aria-hidden><div className="browser-bar"><i/><i/><i/><span>derrickml.com</span></div>
            <div className="screen"><b>{data.profile.name}</b><span>Full-stack software engineer</span><small>Home &nbsp; About &nbsp; Resume &nbsp; Projects</small></div></div>:
            <div className="placeholder"><CodeXml size={60}/>{p.category}</div>}
        </div>
        <div className="project-line">
          <div><p className="meta">{p.category} &nbsp; / &nbsp; {p.status}</p><h3>{preview?p.title:<a href={projectPath(p)} title={site.projects.viewDetailsLabel}>{p.title}</a>}</h3></div>
          <ArrowUpRight size={26}/>
        </div>
        <p>{p.description}</p>
        {preview && <details><summary>{site.projects.viewDetailsLabel}</summary><ProjectDetails project={p} labels={site.projects}/></details>}
      </article>)}
    </div>
  </section>;
}
export function ProjectDetails({project:p,labels}:{project:Project;labels:Portfolio['site']['projects']}) {
  return <div className="prose">
    {p.challenge && <><h3>The challenge</h3><p>{p.challenge}</p></>}
    {p.fullDescription && <><h3>What I built</h3><p>{p.fullDescription}</p></>}
    {p.outcome && <><h3>Outcome</h3><p>{p.outcome}</p></>}
    {p.highlights.length>0 && <><h3>{labels.highlightsTitle}</h3><ul>{p.highlights.map((h,i)=><li key={i}>{h}</li>)}</ul></>}
    {p.technologies.length>0 && <><h3>{labels.technologiesTitle}</h3><p>{p.technologies.join(' / ')}</p></>}
    {p.gallery?.map((src,i)=>image(src)&&<a key={i} href={image(src)} target="_blank" rel="noopener"><img loading="lazy" src={image(src)} alt={p.title+' gallery '+(i+1)}/></a>)}
    <div className="actions">{external(p.liveUrl)&&<a className="pill primary" href={p.liveUrl}>{labels.liveDemoLabel}<ArrowUpRight size={18}/></a>}
    {external(p.repoUrl)&&<a className="resume-link" href={p.repoUrl}>{labels.sourceCodeLabel}<Link2 size={18}/></a>}</div>
  </div>;
}

function About({data}:{data:Portfolio}) {
  const {site:{sections},profile,skills,interests}=data;
  const grouped:Record<string,string[]>=Object.create(null);
  for(const s of skills) {
    const group=s.group || (/arduino|raspberry|c\+\+/i.test(s.name)?'Hardware':/node|php|python|mysql/i.test(s.name)?'Backend':'Web');
    (grouped[group]??=[]).push(s.name);
  }
  return <section className="about" id="about">
    <div className="wrap band columns">
      {sections.about.enabled && <>
        <h2>{sections.about.title==='About'?'About me':sections.about.title}<span>.</span></h2>
        <div className="story"><p>{profile.aboutTitle}</p><p>{plain(profile.aboutText)}</p>
          <dl>{profile.details.map((d,i)=><div key={i}><dt>{d.label}</dt><dd>{plain(d.value)}</dd></div>)}</dl>
        </div>
      </>}
      {sections.skills.enabled && skills.length>0 && <>
        <h2 id="skills">{sections.skills.title}<span>.</span></h2>
        <dl>{Object.entries(grouped).map(([group,items])=><div key={group}><dt>{group}</dt>
          <dd className="skill-list">{items.map((s,i)=><span key={i}><Logo name={s}/>{s}</span>)}</dd></div>)}</dl>
      </>}
      {sections.interests.enabled && interests.length>0 && <>
        <h2 id="interests">{sections.interests.title}<span>.</span></h2>
        <ul className="interests">{interests.map((item,i)=><li key={i} style={{borderColor:item.color}}>{item.name}</li>)}</ul>
      </>}
    </div>
  </section>;
}

function Testimonials({title}:{title:string}) {
  const [quotes,setQuotes]=useState<{name:string;title:string;quote:string;image:string}[]>([]);
  useEffect(()=>{
    const abort=new AbortController();
    fetch('/api/testimonials',{signal:abort.signal}).then(r=>r.ok?r.json():[]).then(rows=>{
      if(Array.isArray(rows))setQuotes(rows.filter(r=>r && typeof r.quote==='string' && r.quote.trim() && typeof r.name==='string' && typeof r.title==='string'));
    }).catch(()=>{});
    return ()=>abort.abort();
  },[]);
  if(!quotes.length)return null;
  return <section className="about"><div className="wrap band columns"><h2>{title}<span>.</span></h2>
    <div>{quotes.map((q,i)=><figure key={i} className="quote"><blockquote>&ldquo;{q.quote}&rdquo;</blockquote>
      <figcaption>{q.name} {q.title && ' / '+q.title}</figcaption></figure>)}</div>
  </div></section>;
}

export default function Home({initial,preview}:{initial:Portfolio;preview:boolean}) {
  const [data,setData]=useState(initial);
  useEffect(()=>{
    if(!preview || window.parent===window)return;
    function receive(e:MessageEvent){
      if(e.origin!==location.origin || e.source!==window.parent || e.data?.type!=='portfolio-preview-data')return;
      setData(e.data.payload);
      requestAnimationFrame(()=>document.getElementById(location.hash.slice(1))?.scrollIntoView());
    }
    window.addEventListener('message',receive);
    window.parent.postMessage({type:'portfolio-preview-ready'},location.origin);
    return ()=>window.removeEventListener('message',receive);
  },[preview]);
  const {site,resume}=data;
  const s=site.sections;
  return <>
    <a className="skip" href="#name">Skip to introduction</a>
    <Header data={data} home preview={preview}/>
    <main id="header">
      <Intro data={data} preview={preview}/>
      {s.projects.enabled && data.projects.length>0 && <ProjectList data={data} preview={preview}/>}
      {(s.about.enabled || s.skills.enabled || s.interests.enabled) && <About data={data}/>}
      {s.resume.enabled && <section id="resume" className="wrap band columns">
        <div><h2>{s.resume.title==='Resume'?'Experience':s.resume.title}<span>.</span></h2>
          {!preview && <a className="resume-link" href="/resume">Full r&eacute;sum&eacute; <ArrowUpRight size={18}/></a>}</div>
        <div className="roles">{resume.experience.map((r,i)=><details key={i} open={i===0}>
          <summary><span><small>{r.period}</small>{r.title}</span><Plus size={20}/></summary>
          <p>{r.organization}</p>{r.bullets?.slice(0,2).map((b,j)=><p key={j}>{b}</p>)}
        </details>)}</div>
      </section>}
      {s.testimonials.enabled && site.testimonials.sourceUrl && <Testimonials title={s.testimonials.title}/>}
      {s.insights.enabled && !!site.insights.length && <section id="insights" className="wrap band columns">
        <h2>{s.insights.title}<span>.</span></h2>
        <div>{site.insights.map((a,i)=><article className="quote" key={i}><small>{a.date}</small>
          <h3>{preview?a.title:<a href={'/insights/'+a.slug}>{a.title} <ArrowUpRight size={21}/></a>}</h3>
          <p>{a.summary}</p>{preview && <p className="whitespace-pre-line">{a.body}</p>}</article>)}</div>
      </section>}
    </main>
    <Contact data={data} preview={preview}/>
  </>;
}
