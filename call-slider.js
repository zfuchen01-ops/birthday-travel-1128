// Native button activation: one icon, one answer, including keyboard and AT.
export function mountCallSlider(button,{onAnswer}={}){
  let answered=false;const events=new AbortController();
  const answer=()=>{if(answered||button.disabled||button.hidden)return;answered=true;button.classList.add('is-answered');onAnswer?.();};
  button.addEventListener('click',answer,{signal:events.signal});
  return {reset(){answered=false;button.classList.remove('is-answered');},destroy(){events.abort();}};
}
