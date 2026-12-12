import type { MetadataRoute } from 'next';
import { origin, read } from './data';
import { projectPath } from './types';
export const dynamic='force-dynamic';
export default async function sitemap():Promise<MetadataRoute.Sitemap> {
  const {projects,site:{sections,insights}}=await read();
  return ['/',...(sections.resume.enabled?['/resume']:[]),
    ...(sections.projects.enabled?projects.map(projectPath):[]),
    ...(sections.insights.enabled?insights.filter(a=>a.published).map(a=>'/insights/'+a.slug):[])
  ].map(path=>({url:origin+path}));
}
