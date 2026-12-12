import { PDFDocument, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { readFile } from 'node:fs/promises';
import { read } from '../data';
import { plain, groups, type Group, contactLine } from '../types';

export async function GET() {
  const data=await read();
  if (!data.site.sections.resume.enabled) return new Response(null,{status:404});
  const r=data.resume;
  const doc=await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const font=await doc.embedFont(await readFile('app/resume.pdf/dm-sans.ttf'));
  const name=r.summary.name||data.profile.fullName||data.profile.name;
  doc.setTitle(name+' | Resume');
  const blue=rgb(.12,.26,.78);
  const ink=rgb(.08,.1,.14);
  let page=doc.addPage([595,842]),y=788;
  function space(min:number) {
    if(y>=min+48)return;
    page=doc.addPage([595,842]); y=788;
  }
  function paragraph(value='',size=10,color=ink,indent=0) {
    if(!value)return;
    const width=495-indent;
    let line='';
    function draw() {
      if(!line)return;
      space(size*1.4);
      page.drawText(line,{font,x:50+indent,y,size,color});
      y-=size*1.42; line='';
    }
    for(const word of value.split(/\s+/)) {
      if(!word)continue;
      const candidate=line?line+' '+word:word;
      if(font.widthOfTextAtSize(candidate,size)<=width){line=candidate;continue}
      draw();
      for(const ch of word) {
        if(font.widthOfTextAtSize(line+ch,size)>width)draw();
        line+=ch;
      }
    }
    draw(); y-=3;
  }
  paragraph(name,23); paragraph(contactLine(data),10,blue); paragraph(plain(r.summary.text));
  for(const k of Object.keys(groups) as Group[]) {
    if(!r[k]?.length)continue;
    space(100);y-=8;paragraph(groups[k],16,blue);
    for(const item of r[k]) {
      space(65);y-=5;
      paragraph(item.title,12);
      paragraph([item.organization||item.institution,item.period].filter(Boolean).join(' / '),10,blue);
      paragraph(plain(item.description));
      for(const b of item.bullets||[])paragraph('- '+b,10,ink,9);
      paragraph(item.publicationUrl);
    }
  }
  if(r.areasOfInterest?.description){space(65);paragraph(r.areasOfInterest.title,16,blue);paragraph(plain(r.areasOfInterest.description))}
  doc.getPages().forEach((p,i)=>p.drawText(String(i+1),{x:535,y:26,size:9,font,color:blue}));
  return new Response(Buffer.from(await doc.save()),{headers:{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="resume.pdf"','Cache-Control':'private, no-store'}});
}
