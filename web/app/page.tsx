import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Script from 'next/script';
import { origin, read } from './data';
import { external, image, portrait, plain } from './types';
import Home from './home';

type Props = {searchParams:Promise<{preview?:string}>};
export async function generateMetadata({searchParams}:Props):Promise<Metadata> {
  const data = await read();
  const {name,meta,tagline} = data.profile;
  const title = meta.title || name;
  const description = meta.description || plain(tagline);
  const images = [image(data.site.design.shareImage) || portrait(data)];
  return {title,description,keywords:meta.keywords,alternates:{canonical:'/'},
    robots:(await searchParams).preview ? {index:false,follow:false} : undefined,
    openGraph:{title,description,images,url:origin,type:'website'},twitter:{card:'summary_large_image',title,description,images}};
}
export default async function Page({searchParams}:Props) {
  const data = await read();
  const preview = (await searchParams).preview === '1';
  const nonce = (await headers()).get('x-nonce') || undefined;
  const person = {'@context':'https://schema.org','@type':'Person',name:data.profile.fullName || data.profile.name,
    url:origin,image:new URL(portrait(data),origin).href,description:data.profile.meta.description,
    sameAs:data.profile.socialLinks.map(s=>external(s.url)).filter(Boolean)};
  const id = data.settings.analytics.googleMeasurementId;
  return <>
    <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{__html:JSON.stringify(person).replace(/</g,'\\u003c')}}/>
    {!preview && id && /^G-[A-Z0-9]+$/i.test(id) && process.env.NODE_ENV === 'production' && <>
      <Script nonce={nonce} src={'https://www.googletagmanager.com/gtag/js?id='+id}/>
      <Script nonce={nonce} id="analytics">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${id}');`}</Script>
    </>}
    <Home initial={data} preview={preview}/>
  </>;
}
