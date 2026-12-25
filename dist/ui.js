const paths={
 home:'M3 10 12 3l9 7v10H15v-6H9v6H3Z',
 subjects:'M12 6C9 4 6 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-4-1-7-1-10 1v14',
 planner:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2M7 3v4m10-4v4M3 10h18m-13 5 3 3 5-5',
 community:'M16 20v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2m10-13a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0m4-3a3.5 3.5 0 0 1 0 7m1 3q4 1 4 6',
 profile:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0m-7-3a3 3 0 1 1-6 0 3 3 0 1 1 6 0M5 19q7-10 14 0',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
 med:'M20 12c4-7-4-12-8-6C8 0 0 5 4 12M6 15l6 6 5-5M2 12h6l2-3 3 7 2-4h7',
 sur:'M5 19 16 8l-2-2L3 17l-1 4 4-1 3-3m6-10 4-4h3q-1 6-5 9l-6 3M5 15l4 4',
 ped:'M20 9q5 3 0 6a8.3 8.3 0 0 1-16 0q-5-3 0-6a8.3 8.3 0 0 1 16 0M9 11v1m6-1v1m-5 3q2 2 4 0M12 3q-4 5 1 4 2-1 0-2',
 ob:'M12 16a6 6 0 1 1 0-12 6 6 0 1 1 0 12v6m-3-3h6M12 3q-3 2-2 5m2-5q3 2 2 5M5 13Q0 11 3 5q2 4 4 3m12 5q5-2 2-8-2 4-4 3',
 focus:'M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0M10 2h4m-2 0v4m6 2 2-2m-8 8 3-4',
 review:'M3 4v6h6M3 10a9 9 0 1 1 1 7M12 8v5l3 2',
 stats:'M4 20v-7m8 7V4m8 16V9',
 moon:'M20 15A9 9 0 0 1 9 3a9.1 9.1 0 1 0 11 12Z',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
 check:'m5 12 5 5 10-11',close:'M6 6l12 12M6 18 18 6',star:'M6 4q0-1 1-1h10q1 0 1 1v17l-6-4-6 4Z',
 fire:'M12 2q0 4-4 8-1-2-1-4C-4 23 21 28 20 13q0-4-8-11ZM12 13q-6 7 0 8 6-1 0-8Z',
 play:'M7 4v16l13-8Z',pause:'M8 5v14M16 5v14',list:'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11',
 down:'m6 9 6 6 6-6',info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0m-10-1v6m0-10v.1',
 award:'M18 9a6 6 0 1 1-12 0 6 6 0 1 1 12 0m-10 5-2 8 6-3 6 3-2-8',
 lock:'M5 10h14v11H5Zm3 0V7a4 4 0 0 1 8 0v3m-4 4v3',
 spark:'M10 3q0 9 8 9-8 0-8 9 0-9-8-9 8 0 8-9ZM19 3v5m-2.5-2.5h5',
 download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',plus:'M12 4v16M4 12h16',target:'M21 12a9 9 0 1 1-9-9m5 9a5 5 0 1 1-5-5m0 5 9-9M17 3v4h4'
}
export const icon=(name,size=21)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="${paths[name]}"/></svg>`
export const esc=x=>String(x??'').replace(/[<>&"']/g,c=>'&#'+c.charCodeAt(0)+';')
export const btn=(a,label,ic='',cl='',id='',attr='')=>`<button type="button" data-a="${a}" data-id="${esc(id)}" class="${cl}" ${attr}>${ic?icon(ic):''}${label}</button>`
export const ib=(a,ic,title,id='',cl='')=>btn(a,'',ic,'ib '+cl,id,`aria-label="${esc(title)}" title="${esc(title)}"`)
export const opt=(value,txt,cur)=>`<option value="${esc(value)}" ${String(cur)===String(value)?'selected':''}>${esc(txt)}</option>`
export const pc=p=>Number(p.toFixed(1))+'%'
export const ring=p=>`<div class="ring" dir="ltr"><svg viewBox="0 0 90 90" aria-hidden="true"><circle cx="45" cy="45" r="39" pathLength="100"/><circle cx="45" cy="45" r="39" pathLength="100" stroke-dasharray="${p} 100" transform="rotate(-90 45 45)" stroke-linecap="${p?'round':'butt'}"/></svg><b>${pc(p)}</b></div>`
export const bar=(v,m)=>`<div class="bar"><i style="width:${v/m*100}%"></i></div>`
export const pair=(a,b)=>`<div class="pair">${a}${b}</div>`
export const panel=(title,html,cls='')=>`<section class="panel ${cls}"><h2>${title}</h2>${html}</section>`
