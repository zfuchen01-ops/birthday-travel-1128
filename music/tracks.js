/**
 * Audio source configuration. BIRTHDAY uses its full original AAC copy from 00:00.
 * The other chapters retain shorter intros; source copies and edit notes remain in ./audio/.
 * Use a same-origin path (e.g. './music/audio/joy.mp3') or an authorized HTTPS URL.
 * Paths resolve against the page URL, not this module. Do not use Apple previews.
 * For a remote server that explicitly supports CORS, set crossOrigin: 'anonymous'
 * to enable the optional clarity filter. Otherwise leave null: native playback
 * still works, but the filter is skipped to avoid a silent Web Audio graph.
 * Local files selected in the player temporarily override src; nothing is uploaded.
 */
export const tracks = {
  yellow: {title:"Close to You",artist:"YELLOW 黄宣",label:"同名的下一首",src:"./music/audio/yellow-close-to-you-live2024.mp3",entry:0,crossOrigin:null},
  joy: {
    title: '你快乐所以我快乐',
    artist: '王菲',
    label: '第一段声音',
    src: './music/audio/joy-short-intro.m4a',
    crossOrigin: null,
    credit: {
      creator: 'Cheung Man Wah / Faye Wong Official Channel 王菲官方频道',
      sourceLabel: 'Wikimedia Commons 原始文件与来源',
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Faye_Wong_You're_Happy,_So_Am_I_王菲-你快樂-所以我快樂_480p.webm",
      license: 'CC BY 3.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
      changes: '从源 MV 提取音轨，网页版本略去开头 20.13 秒并转换为 AAC；原始完整音轨另行保留。',
    },
  },
  birthday: {
    title: 'BIRTHDAY',
    artist: 'Faouzia',
    label: '第二段声音',
    src: './music/audio/birthday-original.m4a',
    crossOrigin: null,
    officialSources: [
      {label: '官方发行入口', url: 'https://stem.ffm.to/birthday-faouzia'},
      {label: 'Audiomack 官方播放页', url: 'https://audiomack.com/faouziaofficial/song/birthday'},
    ],
  },
  everyday: {
    title: '天天',
    artist: '陶喆',
    label: '第三段声音',
    src: './music/audio/everyday-short-intro.m4a',
    crossOrigin: null,
    officialSources: [
      {label: '天天 / Close To You · 官方 MV', url: 'https://www.youtube.com/watch?v=jFKXaWFw8FU'},
      {label: '《I’m OK》专辑购买下载页', url: 'https://www.qobuz.com/nz-en/album/im-ok-david-tao/0825646245383'},
    ],
  },
};
