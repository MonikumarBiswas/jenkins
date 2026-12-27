
pipeline {

    agent any

    tools {
        nodejs 'node-monikumar'
    }

    environment {
        JEST_JUNIT_OUTPUT_DIR = 'reports/junit'
        JEST_JUNIT_OUTPUT_NAME = 'junit.xml'

        DEPLOY_ROOT = '/opt/cicd-demo/node'
        APP_PORT = '3000'
    }

    options {
        skipDefaultCheckout(true)
        timestamps()
        disableConcurrentBuilds()
        buildDiscarder(logRotator(
            numToKeepStr: '10',
            artifactNumToKeepStr: '5'
        ))
    }

    stages {

        // ==========================================
        // 1. CHECKOUT
        // ==========================================

        stage('Checkout') {
            steps {
                checkout scm

                sh '''
                    echo "Branch: $BRANCH_NAME"
                    echo "Build: $BUILD_NUMBER"
                    echo "Node version:"
                    node --version
                    echo "NPM version:"
                    npm --version
                '''
            }
        }

        // ==========================================
        // 2. INSTALL DEPENDENCIES
        // ==========================================

        stage('Install Dependencies') {
            steps {
                sh 'npm ci'
            }
        }

        // ==========================================
        // 3. LINT
        // ==========================================

        stage('Lint') {
            steps {
                sh 'npm run lint'
            }
        }

        // ==========================================
        // 4. TESTS
        // ==========================================

        stage('Tests') {
            steps {
                sh '''
                    mkdir -p reports/junit
                    npm run test:ci
                '''
            }

            post {
                always {
                    junit(
                        testResults: 'reports/junit/junit.xml',
                        allowEmptyResults: false
                    )

                    archiveArtifacts(
                        artifacts: 'coverage/**,reports/junit/**',
                        allowEmptyArchive: true
                    )
                }
            }
        }

        // ==========================================
        // 5. BUILD
        // ==========================================

        stage('Build') {
            steps {
                sh '''
                    npm run build

                    test -f dist/server.js

                    echo "Build completed successfully"
                '''
            }
        }

        // ==========================================
        // 6. PACKAGE
        // ==========================================

        stage('Package') {
            steps {
                sh '''
                    tar -czf node-demo-${BUILD_NUMBER}.tar.gz \
                        dist \
                        package.json \
                        package-lock.json
                '''

                archiveArtifacts(
                    artifacts: "node-demo-${BUILD_NUMBER}.tar.gz",
                    fingerprint: true
                )
            }
        }

        // ==========================================
        // 7. DEPLOY
        // ==========================================

        stage('Deploy') {

            when {
                branch 'main'
            }

            steps {

                sh '''
                    set -eu

                    RELEASE_DIR="$DEPLOY_ROOT/releases/$BUILD_NUMBER"
                    ARTIFACT="node-demo-${BUILD_NUMBER}.tar.gz"

                    echo "Starting deployment..."
                    echo "Release: $RELEASE_DIR"

                    # Create deployment directories
                    mkdir -p "$DEPLOY_ROOT/releases"

                    # Extract artifact
                    rm -rf "$RELEASE_DIR"
                    mkdir -p "$RELEASE_DIR"

                    tar -xzf "$ARTIFACT" -C "$RELEASE_DIR"

                    cd "$RELEASE_DIR"

                    # Install production dependencies
                    npm ci --omit=dev

                    # Verify application files
                    test -f dist/server.js

                    # Stop previous application
                    if [ -f "$DEPLOY_ROOT/app.pid" ]; then

                        OLD_PID=$(cat "$DEPLOY_ROOT/app.pid")

                        if [ -n "$OLD_PID" ] && kill -0 "$OLD_PID" 2>/dev/null; then

                            echo "Stopping old application: $OLD_PID"

                            kill "$OLD_PID"

                            # Wait for graceful shutdown
                            for i in $(seq 1 10); do
                                if ! kill -0 "$OLD_PID" 2>/dev/null; then
                                    break
                                fi
                                sleep 1
                            done

                            # Force stop if necessary
                            if kill -0 "$OLD_PID" 2>/dev/null; then
                                kill -9 "$OLD_PID"
                            fi
                        fi

                        rm -f "$DEPLOY_ROOT/app.pid"
                    fi

                    # Update current release symlink
                    ln -sfn "$RELEASE_DIR" "$DEPLOY_ROOT/current"

                    # Start application
                    echo "Starting new application..."

                    nohup env \
                        JENKINS_NODE_COOKIE=dontKillMe \
                        APP_VERSION="$BUILD_NUMBER" \
                        PORT="$APP_PORT" \
                        node "$DEPLOY_ROOT/current/dist/server.js" \
                        > "$DEPLOY_ROOT/app.log" 2>&1 &

                    NEW_PID=$!

                    echo "$NEW_PID" > "$DEPLOY_ROOT/app.pid"

                    echo "New application PID: $NEW_PID"
                '''
            }
        }

        // ==========================================
        // 8. SMOKE TEST
        // ==========================================

        stage('Smoke Test') {

            when {
                branch 'main'
            }

            steps {

                sh '''
                    set -eu

                    echo "Checking application health..."

                    for i in $(seq 1 15); do

                        if curl -fsS \
                            "http://127.0.0.1:$APP_PORT/health"; then

                            echo "Application is healthy!"
                            exit 0
                        fi

                        echo "Waiting for application..."
                        sleep 2
                    done

                    echo "Application health check failed!"

                    echo "Application logs:"
                    cat "$DEPLOY_ROOT/app.log"

                    exit 1
                '''
            }
        }
    }

    // ==========================================
    // POST BUILD ACTIONS
    // ==========================================

    post {

        success {
            echo 'PIPELINE SUCCESSFUL'
            echo 'All required stages completed.'
        }

        failure {
            echo 'PIPELINE FAILED'
            echo 'Check the failed stage before proceeding.'
        }

        always {
            echo "Build #${BUILD_NUMBER} finished."
            echo "Branch: ${BRANCH_NAME}"
        }
    }
}
