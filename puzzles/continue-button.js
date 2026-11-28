/** The original submit becomes a deliberate second action. Never a navigation timer. */
export function confirmAndContinue(button,{label='下一站',confirmation='✓',onContinue,signal}={}){
  const at=performance.now();let used=false,armed=false,held=false;
  button.dataset.continue='confirming';button.type='button';button.disabled=true;button.textContent=confirmation;
  const arm=event=>{if(event.type==='keydown'){if(event.repeat||held)return;held=true;}if(performance.now()-at>=300)armed=true;};
  button.addEventListener('pointerdown',arm,{signal});button.addEventListener('keydown',arm,{signal});
  button.addEventListener('keyup',()=>{held=false;},{signal});
  button.addEventListener('click',event=>{
    if(used||performance.now()-at<300||event.detail>1)return;
    if(!armed&&event.detail!==0)return;
    used=true;onContinue?.();
    // Revisiting a solved chapter leaves its one navigation control usable.
    setTimeout(()=>{used=false;armed=false;},400);
  },{signal});
  setTimeout(()=>{if(!signal?.aborted){button.textContent=typeof label==='function'?label():label||'下一站';button.dataset.continue='ready';button.disabled=false;}},300);
}
