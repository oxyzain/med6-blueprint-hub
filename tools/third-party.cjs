const esbuild=require('esbuild')
esbuild.buildSync({entryPoints:['vendor/client.js'],format:'esm',outfile:'dist/auth-client.js',minify:true,bundle:true,legalComments:'eof'})
