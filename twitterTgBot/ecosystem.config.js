module.exports = {
  apps: [{
    name: 'sentinelct-tgbot',
    script: 'src/index.js',
    cwd: '/home/arisedev/twitterTgBot',
    env: {
      NODE_ENV: 'production',
    },
    max_memory_restart: '512M',
    restart_delay: 10000,
    exp_backoff_restart_delay: 5000,
    watch: false,
  }],
};
