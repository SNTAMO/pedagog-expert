'use client';
import {useEffect,useState} from 'react';

/** Keep the contact action available until the contact section is reached. */
export default function ProgramAction({title}:{title:string}){
 const [beforeContacts,setBeforeContacts]=useState(true),[heroVisible,setHeroVisible]=useState(false);
 useEffect(()=>{
  const target=document.getElementById('zayavka');if(!target)return;
  const observer=new IntersectionObserver(([entry])=>{
   setBeforeContacts(!entry.isIntersecting&&entry.boundingClientRect.top>window.innerHeight-96);
  },{rootMargin:'0px 0px -96px 0px'});
  observer.observe(target);
  const hero=document.querySelector('.ped-hero-application');
  const heroObserver=new IntersectionObserver(([entry])=>setHeroVisible(entry.isIntersecting&&entry.intersectionRatio===1),{threshold:[0,1]});
  if(hero)heroObserver.observe(hero);
  return()=>{observer.disconnect();heroObserver.disconnect();};
 },[]);
 return <div className="ped-application-bar" hidden={!beforeContacts||heroVisible}><div className="ped-container"><a className="ped-button" href="#zayavka" aria-label={`Связаться по программе «${title}»`} onClick={()=>document.getElementById('zayavka')?.focus({preventScroll:true})}>Связаться по программе</a></div></div>;
}
