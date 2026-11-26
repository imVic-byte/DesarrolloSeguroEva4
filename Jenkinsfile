// =====================================================================
// PNKSecurity U3 - Pipeline CI/CD
// Si una prueba falla (backend o frontend), el pipeline se detiene y
// NO se publica nada: el sitio sigue con la version anterior.
//
// Antes de usarlo en AWS: reemplazar IP_PRIVADA_APP por la IP privada de la
// EC2 de aplicacion y crear la credencial "pnk-deploy-ssh" en Jenkins.
// =====================================================================
pipeline {
    agent any

    options {
        disableConcurrentBuilds()
        skipDefaultCheckout(true)
        buildDiscarder(logRotator(numToKeepStr: '5'))
        timeout(time: 20, unit: 'MINUTES')
    }

    triggers {
        pollSCM('H/2 * * * *')
    }

    environment {
        DEPLOY_HOST  = 'IP_PRIVADA_APP'
        DEPLOY_USER  = 'deploy'
        NODE_OPTIONS = '--max-old-space-size=384'
    }

    stages {
        stage('Obtener codigo') {
            steps {
                checkout scm
            }
        }

        stage('Backend: instalar y probar') {
            steps {
                dir('backend') {
                    sh 'npm ci'
                    // Pruebas de seguridad: 401/403, entradas invalidas, acceso a datos ajenos
                    sh 'npm test'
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
                    sh 'npm test'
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
                    curl --fail -sS "http://$DEPLOY_HOST/" > /dev/null
                    curl --fail -sS "http://$DEPLOY_HOST/api/health"
                    test "$(curl -fsS http://$DEPLOY_HOST/version.txt)" = "$(git rev-parse HEAD)"
                '''
            }
        }
    }

    post {
        failure {
            echo 'Pipeline FALLIDO: no se publico ninguna version nueva.'
        }
        success {
            echo 'Pipeline OK: version publicada y verificada.'
        }
    }
}
