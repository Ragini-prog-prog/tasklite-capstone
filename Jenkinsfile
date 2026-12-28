pipeline {
  agent any

  options {
    timestamps()
  }

  environment {
    // Used by Playwright TS runner (if present) and/or other E2E jobs.
    APP_URL = 'http://localhost:8080'
    // Prevent Playwright from attempting to download browsers during CI unless explicitly desired.
    PLAYWRIGHT_BROWSERS_PATH = '0'
  }

  stages {
    stage('Checkout') {
      steps {
        checkout scm
      }
    }

    stage('Inspect workspace') {
      steps {
        sh '''#!/usr/bin/env bash
          set -euo pipefail
          echo "Branch: $(git rev-parse --abbrev-ref HEAD)"
          test -f index.html
          echo "index.html present"
          ls -la
        '''
      }
    }

    stage('Install Python test dependencies') {
      steps {
        sh '''#!/usr/bin/env bash
          set -euo pipefail
          python3 --version
          python3 -m pip install --upgrade pip
          python3 -m pip install pytest pytest-playwright
        '''
      }
    }

    stage('Install Playwright browsers (Chromium)') {
      steps {
        sh '''#!/usr/bin/env bash
          set -euo pipefail
          python3 -m playwright install --with-deps chromium
        '''
      }
    }

    stage('Run pytest') {
      steps {
        sh '''#!/usr/bin/env bash
          set -euo pipefail
          pytest -q
        '''
      }
    }

    stage('Prepare local HTTP serving artifact') {
      steps {
        sh '''#!/usr/bin/env bash
          set -euo pipefail
          rm -rf dist
          mkdir -p dist
          cp -v index.html dist/
          if [ -d tests ]; then cp -rv tests dist/; fi
          if [ -f README.md ]; then cp -v README.md dist/; fi
          if [ -f DEPLOYMENT_RUNBOOK.md ]; then cp -v DEPLOYMENT_RUNBOOK.md dist/; fi
          echo "Prepared dist/ for static serving"
        '''
      }
    }
  }

  post {
    always {
      archiveArtifacts artifacts: 'dist/**', onlyIfSuccessful: false
      junit allowEmptyResults: true, testResults: '**/junit*.xml'
    }
  }
}
