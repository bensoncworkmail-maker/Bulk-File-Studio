'use strict';
require('./preview-samples.cjs').start().catch(error=>{
 console.error(error);
 require('electron').app.exit(1);
});
