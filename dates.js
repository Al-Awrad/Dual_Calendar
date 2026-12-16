'use strict';
// Store civil days as UTC day numbers. Local midnight may be missing or repeated.
const DAY=86400000;
const dayNo=(year,month,day)=>Date.UTC(year,month,day)/DAY;
const civil=n=>new Date(n*DAY);
const localDate=n=>{
    const d=civil(n);
    return new Date(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate(),12);
};
const localDay=now=>dayNo(now.getFullYear(),now.getMonth(),now.getDate());
const monthNames=['Muharram','Safar','Rabi al-Awwal','Rabi al-Thani','Jumada al-Ula','Jumada al-Thani','Rajab','Sha’ban','Ramadan','Shawwal','Dhu al-Qadah','Dhu al-Hijjah'];
const lower=dayNo(1937,2,14), upper=dayNo(2077,10,16);
const civilFmt=(n,opts)=>civil(n).toLocaleDateString('en-US',{timeZone:'UTC',...opts});
const shortDate=n=>civilFmt(n,{day:'numeric',month:'short'});
const hijriText=h=>h.day+' '+monthNames[h.month]+' '+h.year+' AH';
const keyOf=h=>h.year*12+h.month;
const iso=n=>civil(n).toISOString().slice(0,10);
const monthOf=n=>civil(n).getUTCFullYear()*12+civil(n).getUTCMonth();
const parts=k=>[Math.floor(k/12),k%12];
const first=k=>dayNo(...parts(k),1);
const cached=new Map();
const outstanding=new Map();
const method='HJCoSA';
// https://api.aladhan.com/v1/islamicCalendar/methods
// A response for the wrong month, method or day must never enter the cache.
function validate(data,type,k){
    if(!Array.isArray(data)|| (type==='g'?data.length!==first(k+1)-first(k):![29,30].includes(data.length)))throw Error('Month length');
    let prev;
    return data.map(({gregorian:g,hijri:h},i)=>{
        const n=dayNo(+g.year,g.month.number-1,+g.day);
        const item={n,day:+h.day,month:h.month.number-1,year:+h.year};
        if(g.date!==iso(n).split('-').reverse().join('-')||h.method!==method||![n,item.day,item.month,item.year].every(Number.isInteger)||
            item.day<1||item.day>30||item.month<0||item.month>11||item.year<1356||item.year>1500||
            (type==='g'?n!==first(k)+i:keyOf(item)!==k||item.day!==i+1)) throw Error('Date mismatch');
        if(prev&&(n!==prev.n+1||!(keyOf(item)===keyOf(prev)&&item.day===prev.day+1||
           keyOf(item)===keyOf(prev)+1&&item.day===1&&prev.day>=29)))throw Error('Discontinuous dates');
        prev=item;
        return item;
    });
}
async function requestMonth(type,k){
    const [year,month]=parts(k);
    const url='https://api.aladhan.com/v1/'+(type==='g'?'gToH':'hToG')+'Calendar/'+(month+1)+'/'+year+'?calendarMethod='+method;
    const abort=new AbortController(), timer=setTimeout(()=>abort.abort(),10000);
    try{
        const res=await fetch(url,{signal:abort.signal,cache:'no-store',referrerPolicy:'no-referrer'});
        if(!res.ok)throw Error('Calendar unavailable');
        return validate((await res.json()).data,type,k);
    }finally{clearTimeout(timer)}
}
// A separate, explicitly labeled offline estimate. Never extrapolate from a fixed anchor.
function estimateMonth(type,k){
    const format=new Intl.DateTimeFormat('en-US-u-ca-islamic-umalqura',{timeZone:'UTC',year:'numeric',month:'numeric',day:'numeric'});
    if(format.resolvedOptions().calendar!=='islamic-umalqura')throw Error('No fallback');
    function read(n){
        const f=Object.fromEntries(format.formatToParts(civil(n)).map(v=>[v.type,v.value]));
        return {n,year:+f.year,month:f.month-1,day:+f.day};
    }
    if(type==='g')return Array.from({length:first(k+1)-first(k)},(_,i)=>read(first(k)+i));
    let lo=lower-45,hi=upper+45;
    while(lo<hi){
        const mid=Math.floor((lo+hi)/2);
        if(keyOf(read(mid))<k)lo=mid+1;else hi=mid;
    }
    const days=[];
    for(let i=0;i<30;i++){
        const item=read(lo+i);
        if(keyOf(item)!==k)break;
        days.push(item);
    }
    if(days.length<29)throw Error('Outside range');
    return days;
}
async function load(type,k){
    const key=type+k;
    if(cached.get(key)?.expires>Date.now())return cached.get(key);
    if(outstanding.has(key))return outstanding.get(key);
    const task=(async()=>{
        let items,quality='live';
        try{items=await requestMonth(type,k)}
        catch{
            const saved=cached.get(key);
            if(saved&&saved.quality!=='estimate'){items=saved.items;quality='cached'}
            else{items=estimateMonth(type,k);quality='estimate'}
        }
        const entry={items,quality,expires:Date.now()+(quality==='live'?7200000:300000)};
        cached.set(key,entry);
        return entry;
    })();
    outstanding.set(key,task);
    try{return await task}finally{outstanding.delete(key)}
}
async function fetchCivil(n){
    const entry=await load('g',monthOf(n));
    return entry.items[civil(n).getUTCDate()-1];
}
async function calendars(n,offset,evening){
    const k=monthOf(n),base=first(k),end=first(k+1);
    const ref=n+offset+Number(evening);
    const keys=[...new Set([monthOf(base+offset),monthOf(end-1+offset),monthOf(ref)])];
    const entries=await Promise.all(keys.map(key=>load('g',key)));
    const map=new Map(entries.flatMap(e=>e.items).map(h=>[h.n,h]));
    const selected=map.get(ref);
    let lunar=await load('h',keyOf(selected));
    // If the two endpoints disagree, rebuild the lunar month from complete
    // Gregorian responses. A partial or discontinuous month is never displayed.
    const mismatch=()=>lunar.items.some(h=>{
        const other=map.get(h.n);
        return other&&(other.day!==h.day||keyOf(other)!==keyOf(h));
    });
    if(mismatch()||lunar.quality==='estimate'&&entries.every(e=>e.quality!=='estimate')){
        const start=ref-selected.day+1;
        const required=[...new Set([monthOf(start),monthOf(start+29)])];
        const months=await Promise.all(required.map(key=>load('g',key)));
        const items=months.flatMap(e=>e.items).filter(h=>keyOf(h)===keyOf(selected));
        if(![29,30].includes(items.length)||items.some((v,i)=>v.day!==i+1||v.n!==start+i))
            throw Error('Conflicting calendars');
        lunar={items};
        entries.push(...months);
    }
    entries.push(lunar);
    const quality=entries.some(e=>e.quality==='estimate')?'estimate':entries.some(e=>e.quality==='cached')?'cached':'live';
    return {selected,quality,gregorian:Array.from({length:end-base},(_,i)=>map.get(base+i+offset)),hijri:lunar.items};
}
