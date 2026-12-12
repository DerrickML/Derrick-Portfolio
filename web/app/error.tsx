'use client';
export default function ErrorPage({reset}:{reset:()=>void}){
  return <main className="wrap detail band"><h1>Portfolio unavailable<span>.</span></h1><button className="pill primary" onClick={reset}>Try again</button></main>;
}
