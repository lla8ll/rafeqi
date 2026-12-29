import react from '@vitejs/plugin-react'
export default {plugins:[react()],build:{assetsInlineLimit:999999,rollupOptions:{input:'main.jsx',output:{format:'iife',inlineDynamicImports:true}}}}
