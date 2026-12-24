module.exports={apps:[{
 name:'movix-tv',cwd:__dirname,script:'./start.sh',interpreter:'/bin/bash',
 instances:1,exec_mode:'fork',watch:false,kill_timeout:10000,
 min_uptime:'10s',max_restarts:4,restart_delay:3000,
 env:{PORT:'8791',TV_IP:'192.168.5.50'}
}]};