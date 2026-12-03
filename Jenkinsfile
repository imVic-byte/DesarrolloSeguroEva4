// =====================================================================
// PNKSecurity U3 - Pipeline CI/CD
// Si una prueba falla (backend o frontend), el pipeline se detiene y
// NO se publica nada: el sitio sigue con la version anterior.
// Requiere en Jenkins: plugins SSH Agent y JUnit, y la credencial "pnk-deploy-ssh".
// =====================================================================
pipeline {
    agent any

    options {
        disableConcurrentBuilds()
        skipDefaultCheckout(true)
        buildDiscarder(logRotator(numToKeepStr: '10'))
        timeout(time: 20, unit: 'MINUTES')
    }

    triggers {
        pollSCM('H/2 * * * *')
    }

    environment {
        DEPLOY_HOST  = 'CAMBIAR_IP_PRIVADA_APP'        // ej. 10.0.144.25
        PUBLIC_URL   = 'https://CAMBIAR_DNS_DEL_ALB'   // ej. https://pnk-alb-123.us-east-1.elb.amazonaws.com
        DEPLOY_USER  = 'deploy'
        NODE_OPTIONS = '--max-old-space-size=384'
    }

    stages {
        stage('Obtener codigo') {
            steps {
                checkout scm
                sh 'git log -1 --format="Commit %H - %s (%an)"'
            }
        }

        stage('Backend: instalar y probar') {
            steps {
                dir('backend') {
                    sh 'npm ci'
                    // Pruebas de seguridad: 401/403, entradas invalidas, acceso a datos ajenos
                    sh 'npx vitest run --reporter=default --reporter=junit --outputFile.junit=test-results/junit.xml'
                    sh 'npm run build'
                }
            }
        }

        stage('Frontend: instalar') {
            steps {
                dir('frontend') {
                    sh 'npm ci'
                }
            }
        }

        stage('Frontend: probar') {
            steps {
                dir('frontend') {
                    sh 'npx vitest run --reporter=default --reporter=junit --outputFile.junit=test-results/junit.xml'
                }
            }
        }

        stage('Frontend: construir') {
            steps {
                dir('frontend') {
                    sh '''
                        npm run build
                        git rev-parse HEAD > dist/version.txt
                    '''
                }
            }
        }

        stage('Publicar en EC2') {
            steps {
                sshagent(credentials: ['pnk-deploy-ssh']) {
                    sh '''
                        rsync -r --delete --chmod=D755,F644 \
                          -e "ssh -o StrictHostKeyChecking=yes" \
                          frontend/dist/ "$DEPLOY_USER@$DEPLOY_HOST:/var/www/pnk-frontend/"
                    '''
                }
            }
        }

        stage('Comprobar despliegue') {
            steps {
                sh '''
                    COMMIT="$(git rev-parse HEAD)"
                    # 1) Directo a la EC2 (red privada)
                    curl --fail -sS "http://$DEPLOY_HOST/" > /dev/null
                    curl --fail -sS "http://$DEPLOY_HOST/api/health"
                    test "$(curl -fsS http://$DEPLOY_HOST/version.txt)" = "$COMMIT"
                    # 2) Por la URL publica HTTPS del ALB (-k solo por el certificado autofirmado)
                    curl -kfsS "$PUBLIC_URL/api/health"
                    test "$(curl -kfsS $PUBLIC_URL/version.txt)" = "$COMMIT"
                    echo "Version $COMMIT publicada en $PUBLIC_URL"
                '''
            }
        }
    }

    post {
        always {
            junit allowEmptyResults: true, testResults: '**/test-results/junit.xml'
        }
        success {
            archiveArtifacts artifacts: 'frontend/dist/version.txt', fingerprint: true
            script {
                def sha = sh(returnStdout: true, script: 'git rev-parse --short HEAD').trim()
                currentBuild.description = "commit ${sha} → ${env.PUBLIC_URL}"
            }
            echo 'Pipeline OK: version publicada y verificada.'
        }
        failure {
            echo 'Pipeline FALLIDO: no se publico ninguna version nueva.'
        }
    }
}
