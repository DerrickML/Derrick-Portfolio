import { decodeHTML } from 'entities';

export type Social = {platform:string; url:string};
export type Testimonial = {name:string; title:string; quote:string; image:string};
export type TestimonialSettings = {
  sourceUrl:string; placeholderImage:string; autoplay:boolean; pauseOnHover:boolean;
  speed:number; direction:'left'|'right'; layout:'compact'|'comfortable'|'spotlight';
  style:'cards'|'minimal'|'accent'; avatar:'initials'|'image'|'none'; showTitle:boolean;
};
export type Project = {
  id:string; title:string; description:string; fullDescription:string; category:string; status:string;
  image:string; technologies:string[]; highlights:string[]; liveUrl:string; repoUrl:string;
  gallery?:string[]; challenge?:string; outcome?:string; client:string; startDate:string; endDate:string;
};
export type Article = {title:string; slug:string; date:string; summary:string; body:string; image:string; published:boolean};
export type Entry = {
  title:string; organization?:string; institution?:string; period:string; description?:string; bullets?:string[];
  publicationTitle?:string; publicationUrl?:string;
};
export const groups = {experience:'Experience',education:'Education',certifications:'Certifications',honors:'Honors',research:'Research'};
export type Group = keyof typeof groups;
export type Portfolio = {
  testimonialPreview?:Testimonial[];
  profile:{name:string; fullName:string; tagline:string; aboutTitle:string; aboutText:string; profileImage:string;
    socialLinks:Social[]; details:{label:string; value:string}[]; meta:{title:string;description:string;keywords:string}};
  skills:{name:string;group?:string}[];
  interests:{name:string;icon:string;color:string}[];
  resume:Record<Group,Entry[]> & {summary:{name:string;text:string}; areasOfInterest:{title:string;description:string}};
  contact:{address:string;emails:{address:string}[];phones:{number:string;tel:string}[];socialLinks:Social[]};
  projects:Project[];
  settings:{images:{profileImage:string;backgroundImage:string};analytics:{googleMeasurementId?:string}};
  site:{
    navigation:{id:string;href:string;label:string;enabled:boolean}[];
    sections:Record<string,{title:string;subtitle:string;enabled:boolean}>;
    design:{displayName:string;signature:string;location:string;timezone:string;accent:string;theme:string;github:string;shareImage:string};
    insights:Article[]; projects:Record<string,string>;contactForm:Record<string,string>;contactBoxes:Record<string,string>;
    testimonials:TestimonialSettings;
  };
};
export function plain(text = '') {
  return decodeHTML(text.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g,'')).trim();
}
export function external(value?:string) {
  try {
    const url = new URL(value || '');
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
}
export function image(value?:string) {
  return value && /^\/?assets\/[\w./-]+$/.test(value) && !value.includes('..') ? '/' + value.replace(/^\//,'') : external(value);
}
export function portrait(data:Portfolio) {
  const src = image(data.settings.images.profileImage || data.profile.profileImage);
  return !src || src === '/assets/img/me-0.png' ? '/assets/generated/portrait.webp' : src;
}
export function cover(project:Project) {
  return image(project.image) || (project.id === 'proj-001' ? '/art/irrigation.webp' : '/assets/generated/hero.webp');
}
export function segment(value:string) {
  return encodeURIComponent(value).replace(/[!'()*]/g,c=>'%'+c.charCodeAt(0).toString(16));
}
export function projectPath(item:Project) {
  const slug = item.title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,70);
  return '/projects/' + (slug || 'work') + '--' + segment(item.id);
}
export function display(data:Portfolio) {
  const names = data.profile.name.trim().split(/\s+/);
  return data.site.design.displayName || (names.length > 2 ? names[0] + ' ' + names.at(-1) : data.profile.name);
}
export function contactLine(data:Portfolio) {
  return data.site.sections.contact.enabled ? [data.contact.address,data.contact.emails[0]?.address,data.contact.phones[0]?.number].filter(Boolean).join('  /  ') : '';
}
