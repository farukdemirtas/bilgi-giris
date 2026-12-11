module.exports = {
  apps: [
    {
      name: "bilgi-api",
      cwd: "/var/www/tekgiris",
      script: "server/index.js",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      max_memory_restart: "300M",
      env: {
        NODE_ENV: "production",
      },
    },
  ],
};
