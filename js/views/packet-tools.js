// Original fraction diagrams and parent-assisted tools for homework packets only.
import {html, raw} from '../lib/html.js';
export function fractionFigure(f) {
  const shapes=[];
  for(let i=0;i<f.d;i++) {
    const fill=i<f.n?'#583084':'#fff';
    if(f.kind==='circle') {
      const a=2*Math.PI*i/f.d-Math.PI/2,b=2*Math.PI*(i+1)/f.d-Math.PI/2;
      shapes.push(`<path d="M 100 100 L ${100+80*Math.cos(a)} ${100+80*Math.sin(a)} A 80 80 0 ${b-a>Math.PI?1:0} 1 ${100+80*Math.cos(b)} ${100+80*Math.sin(b)} Z" fill="${fill}" stroke="#222" stroke-width="2"/>`);
    } else if(f.kind==='set') {
      const x=24+(i%6)*30,y=45+Math.floor(i/6)*65;
      shapes.push(`<circle cx="${x}" cy="${y}" r="12" fill="${fill}" stroke="#222" stroke-width="2"/>`);
      if(i<f.n)shapes.push(`<circle cx="${x}" cy="${y}" r="3" fill="#fff"/>`);
    } else shapes.push(`<rect x="10" y="${10+i*180/f.d}" width="160" height="${180/f.d}" fill="${fill}" stroke="#222" stroke-width="2"/>`);
  }
  return html`<figure class="hw-fraction"><svg role="img" aria-label="${f.kind==='set'?'A set of objects. Count all objects and the dotted objects.':'A whole divided into equal parts. Count all parts and the shaded parts.'}" viewBox="0 0 200 200" width="200" height="200">${raw(shapes.join(''))}</svg><span class="sr-only">${Array.from({length:f.d},(_,i)=>html`<span>${f.kind==='set'?'Object':'Part'} ${i+1}: ${i<f.n?'shaded'+(f.kind==='set'?', dotted':''):'unshaded'}. </span>`)}</span></figure>`;
}
export function fractionNumberLine({ n, d, wholes, labelParts, mark = false }) {
  const steps = d * wholes;
  const position = (tick) => 24 + tick * 392 / steps;
  const label = mark ? `Top number line from zero to one. The given fraction ${n}/${d} is marked.` : labelParts
    ? `Number line from zero to one with equal steps. The blank is at tick ${n} after zero. Other fraction ticks are labeled.`
    : `Number line from zero to ${wholes} with ${d} equal steps per whole. X is at tick ${n} after zero.`;
  return html`<figure class="hw-fraction"><svg role="img" aria-label="${label}" viewBox="0 0 440 82" width="440" height="82">
    <path d="M 10 35 H 430 M 10 35 l 8 -5 m -8 5 l 8 5 M 430 35 l -8 -5 m 8 5 l -8 5" fill="none" stroke="currentColor" stroke-width="2"/>
    ${Array.from({ length: steps + 1 }, (_, tick) => {
      const x = position(tick);
      const tickLabel = tick % d === 0 ? tick / d : labelParts && (mark || tick !== n) ? `${tick}/${d}` : '';
      return html`<path d="M ${x} 29 v 12" stroke="currentColor" stroke-width="2"/>
        <text x="${x}" y="62" text-anchor="middle" fill="currentColor" font-size="17">${tickLabel}</text>`;
    })}
    ${mark ? html`<circle cx="${position(n)}" cy="35" r="5" fill="currentColor"/>` : labelParts
      ? html`<rect x="${position(n) - 13}" y="46" width="26" height="21" fill="none" stroke="currentColor" stroke-width="2"/>`
      : html`<circle cx="${position(n)}" cy="35" r="5" fill="currentColor"/><text x="${position(n)}" y="22" text-anchor="middle" fill="currentColor" font-size="17">X</text>`}
  </svg></figure>`;
}
export function drawingTools(run) {
 const st=run.tools||{};
 return html`<div class="card"><h3>Draw equal parts</h3><p>On your class paper, draw a triangle in halves and a rectangle in eighths. Try building those partitions here first.</p>
 <form data-partition="triangle"><h4>Triangle: make two equal parts</h4><label for="triangle-cut">Where should the line go?</label><select id="triangle-cut" name="cut"><option value="">Choose a line</option>${[['middle','Top vertex to the midpoint of the base'],['edge','Top vertex to a point close to a base corner']].map(([v,l])=>html`<option value="${v}"${st.triangle?.cut===v?' selected':''}>${l}</option>`)}</select><button class="btn" type="submit">Draw and check triangle</button><div data-result="triangle" role="status">${st.triangle ? triangleResult(st.triangle.cut) : ''}</div></form>
 <form data-partition="rectangle"><h4>Rectangle: make eight equal parts</h4><label for="partition-rows">Equal rows</label><input id="partition-rows" name="rows" type="number" min="1" max="8" value="${st.rectangle?.rows||1}"><label for="partition-cols">Equal columns</label><input id="partition-cols" name="cols" type="number" min="1" max="8" value="${st.rectangle?.cols||1}"><button class="btn" type="submit">Draw and check rectangle</button><div data-result="rectangle" role="status">${st.rectangle ? rectangleResult(st.rectangle.rows,st.rectangle.cols) : ''}</div></form></div>`;
}
function triangleResult(cut) {
 if(!cut)return html`<p>Choose where to draw your line first.</p>`;
 const x=cut==='middle'?100:45;
 return html`<svg role="img" aria-label="Triangle split from the top vertex to ${cut==='middle'?'the midpoint':'a point near a corner'} of the base" viewBox="0 0 200 160" width="200" height="160"><path d="M100 10 L10 150 L190 150 Z" fill="white" stroke="#222" stroke-width="3"/><path d="M100 10 L${x} 150" stroke="#583084" stroke-width="3"/></svg><p>${cut==='middle'?'Two equal areas: each part is one-half. Now draw it on your paper.':'These parts have different areas. Halves must have equal areas. Try a line to the midpoint of the base.'}</p>`;
}
function rectangleResult(rows,cols) {
 if(!Number.isInteger(rows)||!Number.isInteger(cols)||rows<1||rows>8||cols<1||cols>8)return html`<p>Choose whole numbers from 1 to 8.</p>`;
 const lines=[];for(let i=1;i<rows;i++)lines.push(`<path d="M10 ${10+140*i/rows} H210"/>`);for(let i=1;i<cols;i++)lines.push(`<path d="M${10+200*i/cols} 10 V150"/>`);
 return html`<svg role="img" aria-label="A rectangle with ${rows} equal rows and ${cols} equal columns" viewBox="0 0 220 160" width="220" height="160"><rect x="10" y="10" width="200" height="140" fill="white" stroke="#222" stroke-width="2"/><g stroke="#222" stroke-width="2">${raw(lines.join(''))}</g></svg><p>${rows*cols===8?'Eight equal parts: each part is one-eighth. Now draw it on your paper.':`You made ${rows*cols} equal parts. Eighths need eight equal parts. Change the rows or columns and try again.`}</p>`;
}
const fluencyDetails = (run) => typeof run.packetFluency === 'object'
  ? run.packetFluency : { title: 'My Favorite Author', words: 196 };

export function fluencyTracker(run) {
 const { title, words, timed } = fluencyDetails(run);
 const st=run.tools||{};
 return html`<div class="card"><h3>Class passage: parent-assisted reading tracker</h3><p>Read ${title} from your class paper three times. A grown-up enters words read right (WRR) and errors for each attempt. These are manual records, not automatic scores. ${run.saveInTab ? 'Records stay in this tab. Print to keep a copy.' : 'Print before leaving to keep your record.'}</p>${timed ? html`<div class="btn-row no-print"><button type="button" class="btn" data-reading-timer="start">Start one-minute timer</button><button type="button" class="btn" data-reading-timer="reset">Reset timer</button><span data-timer-display role="timer">1:00</span><span data-timer-status role="status"></span></div>` : ''}<div class="hw-table-scroll"><table class="fluency"><caption>Class passage — three reading attempts${run.saveInTab ? '' : ' (not saved)'}</caption><thead><tr><th scope="col">Record</th>${[1,2,3].map(n=>html`<th scope="col">Read ${n}</th>`)}</tr></thead><tbody>${[['right','Words read right'],['errors','Errors']].map(([key,label])=>html`<tr><th scope="row">${label}</th>${[1,2,3].map(n=>html`<td><input type="number" min="0" max="${words}" step="1" data-fluency="${key}${n}" value="${st[key+n]??''}" aria-label="${label}, class passage read ${n}"></td>`)}</tr>`)}</tbody></table></div><p class="hint">The class page has ${words} words. Count errors only among the words attempted; WRR is words attempted minus errors. Follow the teacher’s directions for what counts as an error.</p></div>`;
}
export function mountPacketTools(app,getRun,signal,onUpdate,save) {
 const updateTimer = () => {
   const display = app.querySelector('[data-timer-display]');
   if (!display) return;
   const deadline = getRun().tools?.deadline;
   const seconds = deadline ? Math.max(0, Math.ceil((deadline - Date.now()) / 1000)) : 60;
   display.textContent = seconds === 60 ? '1:00' : `0:${String(seconds).padStart(2, '0')}`;
   app.querySelector('[data-reading-timer="start"]').disabled = Boolean(deadline && seconds);
   const status = app.querySelector('[data-timer-status]');
   const message = seconds === 0 ? 'Time is up.' : '';
   if (status.textContent !== message) status.textContent = message;
 };
 if (getRun().packetFluency?.timed && app.querySelector('[data-timer-display]')) {
   const interval = setInterval(updateTimer, 200);
   signal.addEventListener('abort', () => clearInterval(interval), { once: true });
   updateTimer();
   app.addEventListener('click', (e) => {
     const action = e.target.closest('[data-reading-timer]')?.dataset.readingTimer;
     if (!action) return;
     const run = getRun();
     (run.tools ||= {}).deadline = action === 'start' ? Date.now() + 60000 : 0;
     save();
     updateTimer();
   }, { signal });
 }
 app.addEventListener('click',e=>{const btn=e.target.closest('[data-hw-nav]');if(!btn)return;const run=getRun();run.pi=Math.max(0,(run.pi||0)+Number(btn.dataset.hwNav));onUpdate();},{signal});
 app.addEventListener('input',e=>{const key=e.target.dataset.fluency;if(key){const run=getRun();(run.tools||={})[key]=e.target.value; save(); const summary=app.querySelector('[data-fluency-summary]');if(summary)summary.textContent=fluencyStatus(run);}},{signal});
 app.addEventListener('submit',e=>{const form=e.target.closest('form[data-partition]');if(!form)return;e.preventDefault();const run=getRun();const kind=form.dataset.partition;const fd=new FormData(form);const st=kind==='triangle'?{cut:fd.get('cut')}:{rows:Number(fd.get('rows')),cols:Number(fd.get('cols'))};(run.tools||={})[kind]=st;form.querySelector('[data-result]').innerHTML=(kind==='triangle'?triangleResult(st.cut):rectangleResult(st.rows,st.cols)).s;},{signal});
}

export function fluencyStatus(run) {
 const { words } = fluencyDetails(run);
 const st=run.tools||{};const filled=[1,2,3].filter(n=>['right','errors'].every(k=>st[k+n]!==undefined && st[k+n]!=='' && Number.isInteger(Number(st[k+n])) && Number(st[k+n])>=0 && Number(st[k+n])<=words) && Number(st['right'+n])+Number(st['errors'+n])<=words).length;
 return `${filled} of 3 reading attempts recorded with valid counts. A grown-up checks accuracy. Print to keep a copy.`;
}
