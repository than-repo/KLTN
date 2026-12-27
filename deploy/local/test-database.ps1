# Run only against a fresh local Compose project, before starting the APIs.
param([Parameter(Mandatory)][ValidatePattern('^kltn-phase2-[a-z0-9]+$')][string]$Project)
$ErrorActionPreference = 'Stop'
Push-Location (Join-Path $PSScriptRoot '..')
try {
    $compose = @('compose', '-p', $Project, '-f', 'compose.yml', '-f', 'compose.local.yml')
    $mysql = docker @compose ps -q mysql
    if ($LASTEXITCODE -ne 0 -or !$mysql) { throw 'Start the disposable MySQL container first.' }
    $image = docker inspect --format '{{.Config.Image}}' $mysql
    if ($image -ne 'mysql:8.4') { throw 'Unexpected database container.' }
    $active = docker @compose ps -q node-service spring-service
    if ($LASTEXITCODE -ne 0 -or $active) { throw 'Stop the local APIs before database tests.' }

    # The MySQL suites require loopback and a database name ending in _test.
    $network = "--network=container:$mysql"
    $url = 'mysql://migration:disposable-migration@127.0.0.1:3306/elearning_test'
    docker build --target test -t elearning-node-test:phase2 ../node-service
    if ($LASTEXITCODE -ne 0) { throw 'NestJS test build failed.' }
    $nodeOptions = @(
        '-e', "FEEDBACK_TEST_DATABASE_URL=$url",
        '-e', "ASSESSMENT_EXPIRY_TEST_DATABASE_URL=$url",
        '-e', "ENROLLMENT_PROGRESS_TEST_DATABASE_URL=$url"
    )
    docker run --rm $network @nodeOptions elearning-node-test:phase2 node --experimental-vm-modules node_modules/jest/bin/jest.js --runInBand --silent
    if ($LASTEXITCODE -ne 0) { throw 'NestJS tests failed.' }

    docker build --target test -t elearning-spring-test:phase2 ../spring-service
    if ($LASTEXITCODE -ne 0) { throw 'Spring test build failed.' }
    $javaOptions = @()
    foreach ($suite in 'CHECKOUT', 'LEARNING', 'DIRECTORY') {
        $javaOptions += @(
            '-e', "${suite}_TEST_JDBC_URL=jdbc:mysql://127.0.0.1:3306/elearning_test?sslMode=REQUIRED",
            '-e', "${suite}_TEST_DB_USER=migration",
            '-e', "${suite}_TEST_DB_PASSWORD=disposable-migration"
        )
    }
    docker run --rm $network @javaOptions elearning-spring-test:phase2 mvn -B -ntp test
    if ($LASTEXITCODE -ne 0) { throw 'Spring tests failed.' }
} finally {
    Pop-Location
}
