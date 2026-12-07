# HestiaCP add multiple NodeJS apps using QuickApp Installer.

You can add multiple websites to your HestiaCP using diferent ports to each one.

When you create create the app with the installer it automatically create:
* **/home/%USER%/%DOMAIN%/private/nodeapp** directory
* Config for **nginx** to use the selected port
* **ecosystem.config.js** with the necessary command to connect **pm2** and run your app Ex. `npm run start`
* **.nvmrc** file with node version if you use NVM

## How to install

1. Install Node: (Using one of these options)
   *  [NodeJS](https://github.com/nodesource/distributions)
   *  [NVM](https://github.com/nvm-sh/nvm#installing-and-updating)
2. Install [PM2](https://pm2.keymetrics.io/)
3. Use **install.sh**
	```bash
	sudo ./install.sh
	```

4. 🚀 You are ready to install an App!!!

## How to use

1. Create new **user** (If you have one no need to create)
2. User needs bash access for app to work, go to **User edit** > **advanced options** > **SSH Access** > **bash**
3. **Add** new web (Ex. acme.com)
4. Go to **edit** this new web and go to **Quick Install App**
5. Select **NodeJS**
   * **Node Version**: If you manage node with nvm, it put a `.nvmrc file in root of nodeapp with selected version. If you installed node without nvm you can remove this file.

   * **Start Script**: It creates a `ecosystem.config.js` file in root of nodeapp with the script that you fill (it should be the one you have in your `package.json`) for PM2 can manage the app.

   * **Port**: You can manage multiple apps with different ports, put different port for each app you have (Ex. 3000).
   It creates `.env` file in root of nodeapp with the selected port, if your app don't use this `.env` file you can remove.

   * **PHP Version**: This is only for HestiaCP you can put any value (**NOT IMPORTANT**)
6. Go to Edit web > Advanced Options > Proxy Template > NodeJS
7. Upload your app with filemanager, clone with git... in `/home/<user>/<domain.com>/private/nodeapp`
8. 🎉 Congratulations you're done!!!

## Support matrix

Checked 2026-12-02. The installer offers one current release of each supported Node.js LTS line; the list lives in `NodeJsValidator::SUPPORTED_NODE_VERSIONS` and is enforced server side.

| Node.js | Status | End of life |
|---------|--------|-------------|
| v26 (Lithium) | Active LTS | Apr 2029 |
| v24 (Krypton) | Active LTS | Apr 2028 |
| v22 (Jod) | Maintenance LTS | Apr 2027 |

PHP lines listed for the app (HestiaCP only, it does not affect the Node app): 8.2 (security fixes end 2026-12-31), 8.3, 8.4, 8.5.

## Attribution and license

This branch is derived from **[JLFdzDev/hestiacp-nodejs](https://github.com/JLFdzDev/hestiacp-nodejs)** by [JLFdzDev](https://github.com/JLFdzDev), which is licensed under the **GNU General Public License v3.0**. Because of that, this branch is distributed under the same license: see [LICENSE](LICENSE) (GPL-3.0, copied from upstream).

Changes made in this branch relative to upstream:

* `install.sh`: strict mode (`set -euo pipefail`), root and HestiaCP presence checks, explicit file and directory modes, idempotent re-runs, configurable `HESTIA_DIR`
* NodeJs QuickInstall app: strict validation of start script, port and Node version
* `bin/v-add-pm2-app`: quoted paths, entrypoint validation, pm2 run as the app user
* Supported Node.js and PHP versions refreshed (see the support matrix)
* CI: shellcheck, `php -l` and the validator tests

## FAQ

### How to change the port if i have a web running

First change proxy template to default, reconfigure the app using the QuickInstall and finally change the proxy template to NodeJS.

### I want to remove the domain

Remove it normally, open the filemanager and remove hestiacp_nodejs_config/web/<domain.com>.
