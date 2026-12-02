<?php

namespace Hestia\WebApp\Installers\NodeJs;

use \Hestia\WebApp\Installers\BaseSetup as BaseSetup;
use \Hestia\WebApp\Installers\NodeJs\NodeJsUtils\NodeJsPaths as NodeJsPaths;
use \Hestia\WebApp\Installers\NodeJs\NodeJsUtils\NodeJsUtil as NodeJsUtil;
use \Hestia\WebApp\Installers\NodeJs\NodeJsUtils\NodeJsValidator as NodeJsValidator;
use Hestia\System\HestiaApp;

class NodeJsSetup extends BaseSetup {

	protected const TEMPLATE_PROXY_VARS = ['%nginx_port%'];
	protected const TEMPLATE_ENTRYPOINT_VARS = ['%app_name%', '%app_start_script%', '%app_cwd%'];

	protected $nodeJsPaths;
	protected $nodeJsUtils;
    protected $appInfo = [ 
        'name' => 'NodeJs',
        'group' => 'node',
        'enabled' => true,
        'version' => '1.0.0',
        'thumbnail' => 'nodejs.png'
    ];
    protected $appname = 'NodeJs';
    protected $config = [
        'form' => [
            'node_version' => [ 
                'type' => 'select',
                'options' => NodeJsValidator::SUPPORTED_NODE_VERSIONS,
            ],
            'start_script' => ['type'=>'text', 'placeholder'=>'npm run start'],
            'port' => ['type' => 'text', 'placeholder' => '3000'],
        ],
        'database' => false,
        'server' => [
            'php' => [
                // PHP lines still receiving security fixes (8.2 ends 2026-12-31)
                'supported' => [ '8.2','8.3','8.4','8.5' ],
            ]
        ],
    ];

	public function __construct($domain, HestiaApp $appcontext) {
		parent::__construct($domain, $appcontext);

		$this->nodeJsPaths = new NodeJsPaths($appcontext);
		$this->nodeJsUtils = new NodeJsUtil($appcontext);
	}
	
    public function install(array $options = null) {
		// Validate before anything is written to disk (entrypoint, nginx conf, .env, config)
		$options = NodeJsValidator::validateOptions($options);

		$this->createAppDir();
		$this->createConfDir();
		$this->createAppEntryPoint($options);
		$this->createAppNvmVersion($options);
		$this->createAppEnv($options);
		$this->createPublicHtmlConfigFile();
		$this->createAppProxyTemplates($options);
		$this->createAppConfig($options);
		$this->pm2StartApp();

		return true;
    }

	public function createAppEntryPoint(array $options = null) {
		$options = NodeJsValidator::validateOptions($options);
		$templateReplaceVars = [$this->domain, trim($options['start_script']), $this->nodeJsPaths->getAppDir($this->domain)];
		
		$data = $this->nodeJsUtils->parseTemplate($this->nodeJsPaths->getAppEntrypointTemplate(), self::TEMPLATE_ENTRYPOINT_VARS, $templateReplaceVars);
		$tmpFile = $this->saveTempFile(implode($data));

		return $this->nodeJsUtils->moveFile(
			$tmpFile, 
			$this->nodeJsPaths->getAppEntryPoint($this->domain)
		);
	}

	public function createAppNvmVersion($options) {
		$options = NodeJsValidator::validateOptions($options);
		$tmpFile = $this->saveTempFile($options['node_version']);

		return $this->nodeJsUtils->moveFile(
			$tmpFile, 
			$this->nodeJsPaths->getAppDir($this->domain, '.nvmrc')
		);
	}

	public function createAppEnv($options) {
		$options = NodeJsValidator::validateOptions($options);
		$data = 'PORT="'. trim($options['port']) . '"';
		
		$tmpFile = $this->saveTempFile($data);

		return $this->nodeJsUtils->moveFile(
			$tmpFile, 
			$this->nodeJsPaths->getAppDir($this->domain, '.env')
		);
	}

	public function createAppProxyTemplates(array $options = null) {
		$options = NodeJsValidator::validateOptions($options);
		$tplReplace = [trim($options['port'])];

		$proxyData = $this->nodeJsUtils->parseTemplate(
			$this->nodeJsPaths->getNodeJsProxyTemplate(), 
			self::TEMPLATE_PROXY_VARS, 
			$tplReplace
		);
		$proxyFallbackData = $this->nodeJsUtils->parseTemplate(
			$this->nodeJsPaths->getNodeJsProxyFallbackTemplate(), 
			self::TEMPLATE_PROXY_VARS,
			$tplReplace
		);

		$tmpProxyFile = $this->saveTempFile(implode($proxyData));
		$tmpProxyFallbackFile = $this->saveTempFile(implode($proxyFallbackData));

		$this->nodeJsUtils->moveFile(
			$tmpProxyFile, 
			$this->nodeJsPaths->getAppProxyConfig($this->domain)
		);
		$this->nodeJsUtils->moveFile(
			$tmpProxyFallbackFile, 
			$this->nodeJsPaths->getAppProxyFallbackConfig($this->domain)
		);
	}

	public function createAppConfig(array $options = null) {
		$options = NodeJsValidator::validateOptions($options);
		$config = 'PORT=' . trim($options['port']) . '|START_SCRIPT="' . trim($options['start_script']) . '"|NODE_VERSION=' . trim($options['node_version']);
		$file = $this->saveTempFile($config);

		return $this->nodeJsUtils->moveFile(
			$file, 
			$this->nodeJsPaths->getConfigFile($this->domain)
		);
	}

	public function createPublicHtmlConfigFile() {
		// This file is created for hestia to detect that there is an installed app when you try to install other app
		$this->appcontext->runUser('v-add-fs-file', [$this->getDocRoot('app.conf')]);
	}

	public function createAppDir() {
		$this->nodeJsUtils->createDir($this->nodeJsPaths->getAppDir($this->domain));
	}

	public function createConfDir() {
		$this->nodeJsUtils->createDir($this->nodeJsPaths->getConfigDir());
		$this->nodeJsUtils->createDir($this->nodeJsPaths->getConfigDir('/web'));
		$this->nodeJsUtils->createDir($this->nodeJsPaths->getDomainConfigDir($this->domain));
	}

	public function pm2StartApp() {
		return $this->appcontext->runUser('v-add-pm2-app', [$this->domain, $this->nodeJsPaths->getAppEntryPointFileName()]);
	}
}