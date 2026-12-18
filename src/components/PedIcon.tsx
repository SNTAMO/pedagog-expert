import type {CSSProperties} from 'react';
const shapes:Record<string,React.ReactNode>={
 phone:<path d="m5 3 3.5-.5 2 5-2.2 1.9a13 13 0 0 0 6.3 6.3l1.9-2.2 5 2L21 19c-.2 1.4-1.5 2.4-3 2.1A20.5 20.5 0 0 1 2.9 6C2.6 4.5 3.6 3.2 5 3Z"/>,
 mail:<><rect x="2.5" y="4.5" width="19" height="15" rx="2.5"/><path d="m4 7 8 6 8-6"/></>,
 book:<><path d="M12 5C8 2 4 3 2 4v16c3-2 7-2 10 0 3-2 7-2 10 0V4c-3-1-7-2-10 1Z"/><path d="M12 5v15"/></>,
 diploma:<><path d="m4 5 14-2c4 0 4 7 0 7L4 12C0 12 0 5 4 5Z"/><path d="M5 5c3 1 3 6 0 7M18 3c-3 1-3 6 0 7"/><circle cx="12" cy="12" r="3"/><path d="m10 15-1 7 3-2 3 1-1-6"/></>,
 blocks:<><path d="m12 2 5 3v6l-5 3-5-3V5ZM7 11l-5 3v6l5 3 5-3v-6M17 11l5 3v6l-5 3-5-3"/></>,
 board:<><path d="M3 3h18v13H3zM8 16l-3 6M16 16l3 6M12 3V1"/></>,
 chat:<><path d="M21 11c0 5-4 8-9 8l-8 3 2-6C0 8 5 2 12 2c5 0 9 4 9 9Z"/><path d="M7 10h.01M12 10h.01M17 10h.01" strokeWidth="3"/></>,
 hand:<><path d="M2 21v-9l6-5h7c3 0 3 4 0 4H9m6 0 4-6c2-2 5 0 3 3l-5 8-9 4H2"/></>,
 mind:<><path d="M9 22v-4H5v-5H2l3-5C7-2 22 0 22 10c0 4-4 6-4 9v3"/></>,
 clock:<><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></>,
 laptop:<><path d="M4 3h16v13H4zM2 20h20l-2-4H4Z"/></>,
 search:<><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></>,
 menu:<path d="M3 5h18M3 12h18M3 19h18"/>,
 close:<path d="m5 5 14 14M19 5 5 19"/>,
 check:<path d="m4 12 5 5L20 6"/>
};
export default function PedIcon({name='book',size=28,className='',style}:{name?:string;size?:number;className?:string;style?:CSSProperties}){
 return <svg className={'ped-icon '+className} style={style} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shapes[name]||shapes.book}</svg>;
}
export const directionIcons:Record<string,string>={doshkolnoe:'blocks',shkolnoe:'book',predmety:'board',logopediya:'chat',defektologiya:'hand',psihologiya:'mind'};
