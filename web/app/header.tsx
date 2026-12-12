'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Menu, Moon, Sun, X } from 'lucide-react';
import { display, type Portfolio } from './types';

export default function Header({data,home=false,preview=false}:{data:Portfolio;home?:boolean;preview?:boolean}) {
  const {navigation,sections,design,insights} = data.site;
  const [open,setOpen] = useState(false);
  const [active,setActive] = useState(home ? '#header' : '');
  const [dark,setDark] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const nav = useRef<HTMLElement>(null);
  const visible = navigation.filter(l=>l.enabled && (l.id==='home' || (sections[l.id]?.enabled && (l.id!=='projects'||data.projects.length))));
  const contact = visible.find(l=>l.id==='contact');
  const label = (v:string) => ({Projects:'Work',Resume:'Experience',Contact:"Let's talk"} as Record<string,string>)[v] || v;
  const order=['home','projects','about','resume'];
  const links = visible.filter(l=>l.id!=='contact').sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id));
  if (sections.insights.enabled && insights.length) links.push({id:'insights',label:sections.insights.title,href:'#insights',enabled:true});
  const initials = display(data).split(/\s+/).map(word=>word[0]).filter(Boolean);

  useEffect(()=>{
    const html = document.documentElement;
    const media = matchMedia('(prefers-color-scheme: dark)');
    function apply() {
      let theme = design.theme;
      try { if (!preview) theme = localStorage.getItem('dm-theme') || theme; } catch {}
      const isDark = theme==='dark' || (theme==='system' && media.matches);
      setDark(isDark);
      html.dataset.theme = isDark ? 'dark' : 'light';
      html.dataset.accent = design.accent;
    }
    apply();
    media.addEventListener('change',apply);
    return ()=>media.removeEventListener('change',apply);
  },[design,preview]);
  useEffect(()=>{
    if (!home) return;
    function highlight() {
      const top = (document.querySelector('header')?.offsetHeight || 0) + 90;
      const nodes = document.querySelectorAll('main[id],main section[id],footer[id]');
      const current = [...nodes].filter(el=>el.getBoundingClientRect().top <= top).at(-1);
      if(current) setActive('#'+current.id);
    }
    highlight();
    window.addEventListener('scroll',highlight,{passive:true});
    return ()=>window.removeEventListener('scroll',highlight);
  },[home,data]);
  useEffect(()=>{
    function close(e:Event) {
      if (e.target instanceof Element && !e.target.closest('header')) setOpen(false);
    }
    document.addEventListener('click',close);
    return ()=>document.removeEventListener('click',close);
  },[]);
  function switchTheme(){
    const next = dark?'light':'dark';
    document.documentElement.dataset.theme=next;
    setDark(!dark);
    try {if(!preview) localStorage.setItem('dm-theme',next)} catch {}
  }
  const title = dark?'Switch to light theme':'Switch to dark theme';
  return <header onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false)}}
    onKeyDown={e=>{if(e.key==='Escape' && open){setOpen(false);toggle.current?.focus()}}}>
    <div className="wrap bar">
      <a className="mark" href="/#header" aria-label={data.profile.name+', home'} onClick={()=>setOpen(false)}>{initials[0]}{initials.length>1 && initials.at(-1)}<span>.</span></a>
      <nav ref={nav} id="navigation" aria-label="Primary" className={open?'open':''}>
        {links.map(l=><a key={l.id} href={(home?'':'/')+l.href} aria-current={active===l.href?'location':undefined} onClick={()=>setOpen(false)}>{label(l.label)}</a>)}
      </nav>
      <div className="flex items-center justify-end gap-3 tools">
        <button className="icon" aria-label={title} title={title} onClick={switchTheme}>{dark?<Sun size={20}/>:<Moon size={20}/>}</button>
        {contact && <a className="talk pill" href={(home?'':'/')+'#contact'} onClick={()=>setOpen(false)}>{label(contact.label)} <ArrowUpRight size={19}/></a>}
        <button id="menu" ref={toggle} aria-label={open?'Close navigation':'Open navigation'} aria-controls="navigation" aria-expanded={open} onClick={e=>{
          if(!open && e.detail===0)requestAnimationFrame(()=>nav.current?.querySelector('a')?.focus());
          setOpen(!open);
        }}>{open?<X/>:<Menu/>}</button>
      </div>
    </div>
  </header>;
}
