'use strict';
const $=id=>document.getElementById(id);
function pref(key,value){
    try{
        if(value===undefined)return localStorage.getItem(key);
        localStorage.setItem(key,value);
    }catch{}
}
let offset=[1,-1].includes(+pref('offset'))?+pref('offset'):0;
let boundary=['manual','midnight'].includes(pref('boundary'))?pref('boundary'):'auto';
let manual=pref('manual')||'18:00';
let lastFix=0;
let point,geoState='idle',sunset=null,solarDay,zone,geoTicket=0;
let today=localDay(new Date()),evening=false,follow=true,n=today,view,serial=0;
const timeFmt=d=>new Date(Math.round(+d/60000)*60000).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
const offsetText=()=>offset===0?'':offset>0?' · +1 day':' · −1 day';
function setTheme(dark){
    document.documentElement.classList.toggle('dark',dark);
    $('theme').textContent=dark?'☀︎':'☾';
    $('theme').title=dark?'Light mode':'Dark mode';
}
setTheme(pref('theme')?pref('theme')==='dark':matchMedia('(prefers-color-scheme: dark)').matches);
$('theme').onclick=()=>{
    const dark=!document.documentElement.classList.contains('dark');
    setTheme(dark);pref('theme',dark?'dark':'light');
};
function calculateSunset(){
    solarDay=today;
    sunset=null;
    if(boundary==='manual'){
        const d=localDate(today);
        d.setHours(...manual.split(':').map(Number),0,0);
        sunset=d;
    }else if(boundary==='auto'&&point){
        // Find the descending horizon crossing on the actual local day,
        // including 23/25-hour DST days. Keep the coordinates on this device.
        const midnight=localDate(today), next=localDate(today+1);
        midnight.setHours(0,0,0,0);next.setHours(0,0,0,0);
        const above=t=>SunCalc.getPosition(new Date(t),point.latitude,point.longitude).altitude > -0.833*Math.PI/180;
        let left=+midnight, visible=above(left);
        while(left<+next){
            let right=Math.min(+next,left+120000);
            const endVisible=above(right);
            if(visible&&!endVisible){
                while(right-left>1000){
                    const mid=Math.floor((right+left)/2);
                    if(above(mid))left=mid;else right=mid;
                }
                sunset=new Date(right);
                break;
            }
            left=right;visible=endVisible;
        }
    }
}
function geoLabel(){
    if(geoState==='busy')return 'Finding your location…';
    if(geoState==='failed')return 'Location unavailable. Allow access or enter sunset manually.';
    if(point)return 'Using your location · '+zone.replaceAll('_',' ');
    return 'Allow location to use your local sunset.';
}
function updateLocation(){
    $('geo').textContent=geoLabel();
    $('locate').disabled=geoState==='busy';
    $('location').textContent=boundary==='midnight'?'Civil date · Midnight':
        sunset?'☀︎  '+(boundary==='manual'?'Manual sunset':'Local sunset')+' · '+timeFmt(sunset):
        geoState==='busy'?'Finding sunset…':point?'No sunset today · Midnight fallback':'Set local sunset · Using midnight';
}
function locate(){
    const ticket=++geoTicket;
    geoState='busy';updateLocation();
    const complete=coords=>{
        if(ticket!==geoTicket)return;
        lastFix=Date.now();point=coords;geoState=point?'ready':'failed';
        calculateSunset();tick();
    };
    if(!navigator.geolocation)return complete(null);
    navigator.geolocation.getCurrentPosition(p=>complete(p.coords),()=>complete(null),
        {timeout:12000,maximumAge:300000});
}
function tick(){
    const now=new Date(),day=localDay(now),currentZone=Intl.DateTimeFormat().resolvedOptions().timeZone;
    const moved=zone&&currentZone!==zone;
    const newDay=today!==day;
    today=day;zone=currentZone;
    if(moved)point=null;
    if(moved||solarDay!==today)calculateSunset();
    const after=sunset!==null&&now>=sunset;
    const changed=after!==evening||newDay||moved;
    evening=after;
    if(changed||!$('location').textContent||geoState!=='busy'&&$('locate').disabled)updateLocation();
    if(changed){
        if(follow)n=today;
        render();
    }
    if((moved||newDay)&&boundary==='auto'&&geoState!=='busy')locate();
}
const events=(day,h)=>[...getGregorianEvents(localDate(day)),...getIslamicEvents(h)];
function select(day,live=false){
    follow=live;
    n=clampDay(day);
    render();
}
const clampDay=day=>Math.max(lower,Math.min(upper,day));
function monthTitle(k){return civilFmt(first(k),{month:'long',year:'numeric'})}
async function jumpHijri(k,day){
    const ticket=++serial;
    if(k<1356*12||k>1500*12+11){showRange();return}
    try{
        const entry=await load('h',k);
        if(ticket!==serial)return;
        const target=entry.items[Math.min(day,entry.items.length)-1].n-offset;
        if(target!==clampDay(target)){showRange();return}
        select(target);
    }catch{if(ticket===serial)showError()}
}
function navigate(lunar,direction){
    if(lunar){
        const h=view.selected;
        jumpHijri(keyOf(h)+direction,h.day);
    }else{
        const k=monthOf(n)+direction;
        const target=Math.min(first(k)+civil(n).getUTCDate()-1,first(k+1)-1);
        if(target<lower&&n===lower||target>upper&&n===upper){showRange();return}
        select(target);
    }
}
function drawPanel(id,items,h,active){
    const lunar=id==='hijri',el=$(id);
    const label=lunar?'Hijri':'Gregorian';
    const title=lunar?monthNames[h.month]+' '+h.year+' AH':monthTitle(monthOf(n));
    const fragment=document.createDocumentFragment();
    const start=civil(items[0].n-offset).getUTCDay();
    items.forEach((item,index)=>{
        const day=item.n-offset, d=civil(day);
        const button=document.createElement('button');
        const isToday=lunar?day===today+Number(evening):day===today;
        const marked=lunar?day===active:day===n;
        button.className='day'+(isToday?' current':'')+(marked?' active':'');
        if(!index)button.style.gridColumnStart=start+1;
        if(isToday)button.setAttribute('aria-current','date');
        button.setAttribute('aria-pressed',String(marked));
        const titles=events(day,item);
        button.title=[civilFmt(day,{dateStyle:'full'}),hijriText(item),...titles].join(' · ');
        button.setAttribute('aria-label',button.title);
        button.innerHTML=(lunar?item.day:d.getUTCDate())+'<span class="sub">'+(lunar?shortDate(day):item.day+' '+['Muh','Saf','Rab I','Rab II','Jum I','Jum II','Raj','Sha','Ram','Shaw','Qad','Hij'][item.month])+'</span>'+(titles.length?'<i></i>':'');
        button.disabled=day!==clampDay(day);
        button.onclick=()=>select(day);
        fragment.append(button);
    });
    el.innerHTML='<div class="heading"><button class="arrow" aria-label="Previous '+label+' month">‹</button><div><small>'+label+'</small><h3>'+title+'</h3></div><button class="arrow" aria-label="Next '+label+' month">›</button></div><div class="week">'+
        ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(w=>'<span>'+w+'</span>').join('')+'</div><div class="grid"></div>';
    el.querySelector('.grid').append(fragment);
    el.querySelectorAll('.arrow').forEach((button,i)=>button.onclick=()=>navigate(lunar,i?1:-1));
}
function drawEvents(h){
    const el=$('occasions');
    el.replaceChildren();
    const current=events(n,h);
    if(current.length)el.textContent=current.join(' · ');
    else{
        el.textContent='Upcoming this month';
        const upcoming=view.gregorian.filter(v=>v.n-offset>n&&events(v.n-offset,v).length).slice(0,3);
        if(!upcoming.length)el.textContent='No special occasions on this date.';
        for(const v of upcoming){
            const day=v.n-offset,b=document.createElement('button');
            b.textContent=shortDate(day)+' · '+events(day,v).join(' · ');
            b.onclick=()=>select(day);
            el.append(b);
        }
    }
}
function showRange(){$('warning').textContent='Calendar coverage runs from 14 March 1937 to 16 November 2077.'}
function showError(){
    $('warning').textContent='Could not verify matching dates. Refresh dates to retry.';
}
async function render(){
    const ticket=++serial;
    const after=follow&&evening;
    const focus=document.activeElement, container=focus.closest('.panel');
    const restore=container&&focus.matches('button')?[container,focus.getAttribute('aria-label')]:null;
    $('mode').textContent=follow?'Today':'Selected date';
    $('weekday').textContent=civilFmt(n,{weekday:'long'});
    $('civil').textContent=civilFmt(n,{day:'numeric',month:'long',year:'numeric'});
    $('period').textContent=after?'After sunset':follow&&sunset?'Before sunset':follow?'Civil date':'Daytime date';
    $('lunar').textContent='Checking…';
    $('source').textContent='Saudi calendar'+offsetText();
    $('warning').textContent='';
    $('explain').textContent=after?'After sunset, the highlighted Hijri day pairs with tomorrow’s daylight.':'Choose a date in either calendar to see its daytime equivalent.';
    $('ramadan').disabled=true;
    document.querySelector('.pair').inert=true;
    $('occasions').textContent='';
    $('gregorian').style.opacity=$('hijri').style.opacity='.55';
    try{
        if(n+offset+Number(after)<lower||n+offset+Number(after)>upper)throw RangeError();
        const result=await calendars(n,offset,after);
        if(ticket!==serial)return;
        view=result;
        const {selected:h,quality}=view;
        $('lunar').textContent=hijriText(h);
        if(quality!=='live'){
            $('source').textContent=(quality==='estimate'?'Umm al-Qura estimate':'Cached Saudi date')+offsetText();
            $('warning').textContent='Live calendar data unavailable. Dates may differ from local announcements. Retrying automatically.';
        }
        drawPanel('gregorian',view.gregorian,h,n);
        drawPanel('hijri',view.hijri,h,n+Number(after));
        drawEvents(h);
    }catch(e){
        if(ticket!==serial)return;
        $('lunar').textContent='Unavailable';
        $('source').textContent='Hijri date';
        $('gregorian').replaceChildren();$('hijri').replaceChildren();
        if(e instanceof RangeError)showRange();else showError();
    }finally{
        if(ticket===serial){
            $('ramadan').disabled=false;
            document.querySelector('.pair').inert=false;
            $('gregorian').style.opacity=$('hijri').style.opacity='';
            if(restore&&document.activeElement===document.body){
                const buttons=[...restore[0].querySelectorAll('button')];
                buttons.find(b=>b.getAttribute('aria-label')===restore[1])?.focus({preventScroll:true});
            }
        }
    }
}
$('today').onclick=()=>select(today,true);
$('ramadan').onclick=async()=>{
    const ticket=serial;
    try{
        const h=await fetchCivil(today+offset+Number(evening));
        if(ticket===serial)jumpHijri((h.year+Number(h.month>=8))*12+8,1);
    }catch{if(ticket===serial)showError()}
};
$('jump').onclick=()=>{$('dateInput').value=iso(n);$('picker').showModal()};
$('back').onclick=()=>$('picker').close();
$('picker').querySelector('form').onsubmit=()=>select($('dateInput').valueAsNumber/DAY);
function updateInputs(){
    $('manual').hidden=$('boundary').value!=='manual';
    $('manual').required=!$('manual').hidden;
}
$('settings').onclick=$('location').onclick=()=>{
    $('adjust').value=String(offset);$('boundary').value=boundary;$('manual').value=manual;
    updateInputs();updateLocation();$('options').showModal();
};
$('locate').onclick=()=>{$('boundary').value='auto';updateInputs();locate()};
$('boundary').onchange=updateInputs;
$('cancel').onclick=()=>$('options').close();
$('options').querySelector('form').onsubmit=()=>{
    offset=Number($('adjust').value);boundary=$('boundary').value;manual=$('manual').value||'18:00';
    pref('offset',offset);pref('boundary',boundary);pref('manual',manual);
    calculateSunset();tick();updateLocation();render();
    if(boundary==='auto'&&!point&&geoState==='idle')locate();
};
function refresh(){cached.forEach(entry=>entry.expires=0);tick();render()}
$('refresh').onclick=refresh;
window.addEventListener('online',refresh);
document.addEventListener('visibilitychange',()=>{
    if(!document.hidden){
        tick();render();
        if(boundary==='auto'&&point&&Date.now()-lastFix>1800000&&geoState!=='busy')locate();
    }
});
tick();render();
if(boundary==='auto')locate();
setInterval(()=>{if(!document.hidden)tick()},1000);
setInterval(()=>{if(!document.hidden&&[...cached.values()].some(e=>e.expires<=Date.now()))render()},300000);
