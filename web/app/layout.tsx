import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { origin } from './data';
import './globals.css';

export const metadata:Metadata = {
  metadataBase:new URL(origin), icons:{icon:'/assets/generated/favicon.png',apple:'/assets/generated/touch.png'}
};
export default async function Layout({children}:{children:React.ReactNode}) {
  const nonce = (await headers()).get('x-nonce') || undefined;
  return <html lang="en" suppressHydrationWarning>
    <head>
      <script nonce={nonce} dangerouslySetInnerHTML={{__html:"try{const t=localStorage.getItem('dm-theme');if(t==='dark'||t==='light')document.documentElement.dataset.theme=t}catch{}"}}/>
    </head>
    <body>{children}</body>
  </html>;
}
