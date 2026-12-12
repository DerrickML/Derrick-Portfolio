import { origin } from './data';
export default function robots() {
  return {rules:{userAgent:'*',allow:'/',disallow:['/admin','/api/','/*?preview=']},sitemap:origin+'/sitemap.xml'};
}
