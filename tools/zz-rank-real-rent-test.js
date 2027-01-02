require('child_process').spawnSync(process.execPath, [require('path').join(__dirname, 'zz-rank-real.js'), 'rent'], { stdio: 'inherit' }).status && (process.exitCode = 1);
