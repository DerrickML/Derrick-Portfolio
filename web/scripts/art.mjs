import { mkdir, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import * as icons from 'simple-icons';

const dir = 'public/art';
await mkdir(dir, {recursive: true});
for (const image of ['irrigation', 'cobalt']) {
  await sharp('../mockup/assets/' + image + '.png').resize({width: 1200}).webp({quality: 88}).toFile(dir + '/' + image + '.webp');
}
const names = ['Javascript','Nodedotjs','Css','Wordpress','Arduino','Raspberrypi','Html5','Cplusplus','Php','Python','Mysql','React','Nextdotjs','Typescript','Linux','Docker','Git','Mongodb','Express','Nginx','Github','X'];
const symbols = names.map(name => {
  const {path, slug} = icons['si' + name];
  return '<symbol id="' + slug + '" viewBox="0 0 24 24"><path d="' + path + '"/></symbol>';
});
await writeFile(dir + '/skills.svg','<svg xmlns="http://www.w3.org/2000/svg">' + symbols.join('') + '</svg>');
