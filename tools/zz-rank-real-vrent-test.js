require('child_process').spawnSync(process.execPath, [require('path').join(__dirname, 'zz-rank-real.js'), 'vrent'], { stdio: 'inherit' }).status && (process.exitCode = 1);
