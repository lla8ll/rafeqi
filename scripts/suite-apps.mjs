import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import * as icons from 'lucide-react'
import { suiteGroups, installationName } from '../src/modules/home/suite.js'

// Generate independent install identities from the same registry as the directory.
export function entries() {
  const read = name => readFileSync(new URL('../src/modules/'+name, import.meta.url),'utf8')
  const modules = [...read('registry.js').matchAll(/^import (\w+) from /gm)]
    .map(m=>m[1]).filter(id=>!['home','account','settings','example'].includes(id))
    .map(id=>{
      const source=read(id+'/index.jsx')
      const title=source.match(/^  title: '([^']+)'/m)?.[1]
      const icon=source.match(/^  icon: (\w+)/m)?.[1]
      const color=source.match(/^  color: '(#\w+)'/m)?.[1]
      if(!title || !icons[icon] || !color) throw Error('Missing app metadata: '+id)
      return {id,title,icon,color}
    })
  return suiteGroups(modules).filter(g=>!g.href).map(g=>{
    const scope='/apps/'+g.id+'/'
    return {...g,manifest:{id:scope,scope,start_url:scope,name:installationName(g),short_name:g.title,
      display:'standalone',dir:'rtl',lang:'ar',background_color:'#101C42',theme_color:g.color,
      icons:[192,512].map(size=>({src:scope+size+'.png',type:'image/png',sizes:size+'x'+size}))}}
  })
}

export default function suiteApps() {
  return {name:'suite-installations', apply:'build', enforce:'post',
    async writeBundle({dir}) {
      const html=readFileSync(join(dir,'index.html'),'utf8')
      mkdirSync(join(dir,"apps"),{recursive:true})
      writeFileSync(join(dir,"apps/index.html"),html)
      for(const {manifest,icon,color,title} of entries()){
        const folder=join(dir,manifest.scope)
        mkdirSync(folder,{recursive:true})
        writeFileSync(join(folder,'manifest.webmanifest'), JSON.stringify(manifest))
        const page=html.replace(/<title>.*?<\/title>/,'<title>'+manifest.name+'</title>')
          .replace('content="رفيقي"','content="'+title+'"')
          .replace('content="رفيقي — Rafeqi"','content="'+manifest.name+'"')
          .replaceAll('https://rafeqi.3bot.dev/"','https://rafeqi.3bot.dev'+manifest.scope+'"')
          .replace('https://rafeqi.3bot.dev/icons/icon-512.png','https://rafeqi.3bot.dev'+manifest.scope+'512.png')
          .replace('/apple-touch-icon.png',manifest.scope+'192.png')
          .replace('/manifest.webmanifest',manifest.scope+'manifest.webmanifest')
        writeFileSync(join(folder,'index.html'),page)
        const mark=renderToStaticMarkup(createElement(icons[icon],{size:268,x:122,y:122,color:'#fff',strokeWidth:1.8}))
        const svg='<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" fill="#101c42"/><rect x="40" y="40" width="432" height="432" rx="144" fill="'+color+'"/>'+mark+'</svg>'
        for (const size of [192,512]) await sharp(Buffer.from(svg)).resize(size).png().toFile(join(folder,size+'.png'))
      }
    }}
}
