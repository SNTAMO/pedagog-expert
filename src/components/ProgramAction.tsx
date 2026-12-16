'use client';
import {useEffect,useState} from 'react';

/** An action remains available while the hero button is offscreen, until the form is reached. */
export default function ProgramAction({title}:{title:string}){
 const [beforeForm,setBeforeForm]=useState(true),[heroVisible,setHeroVisible]=useState(false);
 useEffect(()=>{
  const target=document.getElementById('zayavka');if(!target)return;
  const observer=new IntersectionObserver(([entry])=>{
   setBeforeForm(!entry.isIntersecting&&entry.boundingClientRect.top>window.innerHeight-96);
  },{rootMargin:'0px 0px -96px 0px'});
  observer.observe(target);
  const hero=document.querySelector('.ped-hero-application');
  const heroObserver=new IntersectionObserver(([entry])=>setHeroVisible(entry.isIntersecting&&entry.intersectionRatio===1),{threshold:[0,1]});
  if(hero)heroObserver.observe(hero);
  return()=>{observer.disconnect();heroObserver.disconnect();};
 },[]);
 return <div className="ped-application-bar" hidden={!beforeForm||heroVisible}><div className="ped-container"><a className="ped-button" href="#zayavka" aria-label={`Подать заявку на программу «${title}»`} onClick={()=>document.getElementById('zayavka')?.focus({preventScroll:true})}>Подать заявку на обучение</a></div></div>;
}
