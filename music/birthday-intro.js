import {birthdayPrelude as config} from './birthday-cues.js';

/** One owner for the gated pickup and the continuous original. Audio-clock cuts,
 * one bounded queued tap, and epochs prevent late promises from reviving sound. */
export function createBirthdayIntro({environment,unlock,onChange}){
  let active=false,done=false,index=0,offset=0,source=null,buffer=null,loading=null;
  let started=0,sourceOffset=0,sourceDuration=0,epoch=0,pending=false,queued=false,mode='ready',error='',raf=0;
  const listeners=new Set();
  function position(){const e=environment();return source?Math.min(sourceOffset+Math.max(0,e.context.currentTime-started),sourceOffset+sourceDuration):e.audio&&!e.audio.paused?e.audio.currentTime:offset;}
  function snapshot(){return{active,done,index,count:config.cues.length,position:position(),queued,mode,error,review:config.review};}
  function emit(){const s=snapshot();listeners.forEach(f=>f(s));onChange?.(s);}
  function setMode(value){mode=value;emit();}
  function stopNode(){if(!source)return;offset=position();const node=source;source=null;node.onended=null;try{node.stop();}catch{}node.disconnect();}
  function stop(){++epoch;pending=false;queued=false;cancelAnimationFrame(raf);raf=0;stopNode();const e=environment();if(e.audio&&!e.audio.paused){offset=e.audio.currentTime;e.audio.pause();}setMode(done?'complete':'ready');}
  async function prepare(){
    const e=environment();
    if(!e.compatible)throw Error('更换后的音源未校准前奏，请选择直接听歌。');
    if(loading)return loading;if(buffer&&e.audio?.readyState>=3)return buffer;
    const pcmReady=buffer?Promise.resolve(buffer):fetch(config.pcm).then(r=>{if(!r.ok)throw Error('前奏没有载入，点哨子重试。');return r.arrayBuffer();}).then(data=>e.context.decodeAudioData(data)).then(b=>{buffer=b;return b;});
    loading=Promise.all([pcmReady,e.ready()]).then(async([b])=>{
      // Prepare the full native file AND its final pickup seek before any click.
      if(!done&&index===0&&offset===0&&e.audio.paused){
        await new Promise((resolve,reject)=>{const a=e.audio;let timer;const finish=()=>{clearTimeout(timer);a.removeEventListener('seeked',finish);a.removeEventListener('error',fail);resolve();};const fail=()=>{clearTimeout(timer);a.removeEventListener('seeked',finish);a.removeEventListener('error',fail);reject(Error('原曲续播尚未准备好，请重试。'));};a.addEventListener('seeked',finish,{once:true});a.addEventListener('error',fail,{once:true});timer=setTimeout(fail,8000);a.currentTime=config.cues.at(-1).start;if(a.readyState>=3&&!a.seeking)finish();});
      }return b;
    }).finally(()=>{loading=null;});
    return loading;
  }
  function watchMain(){
    raf=0;if(!active||mode!=='continuous')return;
    const e=environment();offset=e.audio.currentTime;
    if(!done&&offset>=config.cues.at(-1).end){done=true;index=config.cues.length;emit();}
    if(!done){emit();raf=requestAnimationFrame(watchMain);}
  }
  async function main(from,token){
    const e=environment();if(!e.audio)throw Error('原曲没有载入。');
    await e.ready();if(token!==epoch||!active||e.paused())return false;
    if(Math.abs(e.audio.currentTime-from)>.002)e.audio.currentTime=from;e.setFullLevel();
    await e.audio.play();
    if(token!==epoch||!active||e.paused()){if(!active||e.paused())e.audio.pause();return false;}
    pending=false;mode='continuous';error='';emit();watchMain();return true;
  }
  async function trigger(){
    if(!active)return false;
    if(done){if(mode==='continuous')return true;return continuous();}
    if(environment().paused()){setMode('paused');return false;}
    if(source||pending){queued=true;emit();return true;}
    if(mode==='continuous')return true;
    pending=true;error='';const token=++epoch;setMode('loading');
    try{
      await unlock();if(token!==epoch||!active)return false;
      const e=environment();if(e.paused()){pending=false;setMode('paused');return false;}
      const pcm=await prepare();if(token!==epoch||!active||e.paused())return false;
      const cue=config.cues[index];offset=Math.max(cue.start,offset);
      if(cue.handoff)return await main(offset,token);
      const node=e.context.createBufferSource();node.buffer=pcm;node.connect(e.input);e.setFullLevel();
      source=node;sourceOffset=offset;sourceDuration=cue.end-offset;started=e.context.currentTime;
      node.onended=()=>{if(source!==node||token!==epoch||!active)return;source=null;node.disconnect();offset=cue.end;index++;pending=false;const again=queued;queued=false;setMode('waiting');if(again)void trigger();};
      node.start(started,sourceOffset,sourceDuration);pending=false;setMode('playing');return true;
    }catch(err){if(token!==epoch||!active)return false;pending=false;queued=false;error=err.message||'声音暂时无法播放，请点哨子重试。';setMode('error');return false;}
  }
  async function continuous(){
    if(!active||environment().paused()){setMode('paused');return false;}
    const from=position();stop();active=true;pending=true;error='';const token=epoch;setMode('loading');
    try{await unlock();if(token!==epoch||!active)return false;return await main(from,token);}catch(err){if(token!==epoch)return false;pending=false;error='原曲暂时无法播放，请重试。';setMode('error');return false;}
  }
  return{
    enter(){active=true;error='';emit();const e=environment();if(e.context)void prepare().catch(()=>{});if(done&&!e.paused())void continuous();},
    trigger,continuous,
    sourceChanged(){stop();buffer=null;loading=null;done=false;index=0;offset=0;error='';setMode('ready');},
    restart(){stop();done=false;index=0;offset=0;const e=environment();if(e.audio)e.audio.currentTime=0;error='';setMode('ready');},
    suspend(){stop();active=false;emit();},
    pause(){stop();setMode('paused');},
    snapshot,subscribe(fn){listeners.add(fn);fn(snapshot());return()=>listeners.delete(fn);},
    ownsPlayback(){return active;},isPlaying(){return Boolean(source||pending||mode==='continuous'&&!environment().audio?.paused);},
    destroy(){stop();active=false;listeners.clear();buffer=null;},
  };
}
