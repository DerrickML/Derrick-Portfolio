'use client';
import { useState, type FormEvent } from 'react';
import { ArrowUp, ArrowUpRight, Check, Copy, Send } from 'lucide-react';
import { type Portfolio, external } from './types';

export default function Contact({data,preview}:{data:Portfolio;preview:boolean}) {
  const {contact,profile,site} = data;
  const labels = site.contactForm;
  const [question,setQuestion] = useState('');
  const [busy,setBusy] = useState(false);
  const [status,setStatus] = useState('');
  const [copied,setCopied] = useState('');
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || preview) return;
    const form = event.currentTarget;
    setBusy(true); setStatus('');
    try {
      const response = question ? await fetch('/send-email',{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(form)))
      }) : await fetch('/api/contact/challenge',{cache:'no-store'});
      if (response.status===429) throw new Error('Too many requests. Try again in a few minutes.');
      if (!response.headers.get('content-type')?.includes('application/json')) throw new Error(labels.errorFallback);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || labels.errorFallback);
      if (!question && result.question) {
        setQuestion(result.question);
        requestAnimationFrame(()=>form.querySelector<HTMLInputElement>('input[name=answer]')?.focus());
      } else if (question && result.success===true) {
        form.reset();setQuestion('');setStatus(labels.sentMessage || labels.successFallback);
      } else throw new Error(labels.errorFallback);
    } catch(err) {
      setQuestion('');
      setStatus(err instanceof Error ? err.message : labels.errorFallback);
    } finally {setBusy(false)}
  }
  return <footer id="contact" className={site.sections.contact.enabled?'':'minimal'}>
    <div className="wrap band">
      {site.sections.contact.enabled && <div className="contact-grid">
        <div>
          <h2>{site.sections.contact.title==='Contact'?"Let's talk":site.sections.contact.title}<span>.</span></h2>
          {contact.emails.map(({address},i)=><div className="mail" key={i}>
            <a href={'mailto:'+address}>{address}<ArrowUpRight size={22}/></a>
            <button className="icon copy" aria-label="Copy email address" title="Copy email address" onClick={async()=>{
              try { await navigator.clipboard.writeText(address);setCopied(address);setTimeout(()=>setCopied(''),2200); }
              catch {setCopied('Select the email address to copy it.')}
            }}>{copied===address?<Check size={18}/>:<Copy size={18}/>}</button>
          </div>)}
          <span role="status" className="text-sm">{copied.includes('@')?'Email copied':copied}</span>
          {contact.phones.map((p,i)=><p key={i}><a href={'tel:'+p.tel}>{p.number}</a></p>)}
          <p className="mt-4">{contact.address}</p>
          <div className="mt-4 flex flex-wrap gap-4">{contact.socialLinks.map(s=>external(s.url)&&<a key={s.url} href={s.url}>{s.platform}</a>)}</div>
        </div>
        <form className="contact-form" onSubmit={submit}>
          <fieldset disabled={busy || preview}>
            {(['name','email','subject','message'] as const).map((field,i)=>{
              const common = {name:field,maxLength:[200,254,500,5000][i],required:true};
              return <label key={field}>{labels[field+'Placeholder']}{i===3?<textarea rows={4} {...common}/>:<input type={i===1?'email':'text'} autoComplete={i<2?field:'off'} {...common}/>}</label>;
            })}
            {question && <label>{labels.captchaTitle}: {question}<input name="answer" required inputMode="numeric" autoComplete="off"/></label>}
            <button className="pill primary" type="submit">{busy?(question?labels.sendingLabel:labels.loadingLabel):question?labels.captchaSubmitLabel:labels.submitLabel}<Send size={17}/></button>
          </fieldset>
          <p role="status">{status}</p>
        </form>
      </div>}
      <div className="footline"><span>&copy; {new Date().getFullYear()} {profile.name}</span><a href="#header">Back to top <ArrowUp size={16}/></a></div>
    </div>
  </footer>;
}
