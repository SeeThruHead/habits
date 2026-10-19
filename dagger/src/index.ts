import { dag, Directory, Secret, object, func } from "@dagger.io/dagger"

@object()
export class HabitsCi {
  @func()
  async check(source: Directory): Promise<string> {
    return dag
      .container()
      .from("oven/bun:1.4.2")
      .withDirectory("/app", source, {
        exclude: ["node_modules", ".data*", ".env*", "dist", "coverage", "dagger/sdk", ".moon/cache"]
      })
      .withWorkdir("/app")
      .withExec([
        "sh",
        "-c",
        "apt-get update -qq && apt-get install -y -qq --no-install-recommends git ca-certificates"
      ])
      .withExec(["git", "config", "--global", "--add", "safe.directory", "/app"])
      .withExec(["bun", "install", "--frozen-lockfile", "--ignore-scripts"])
      .withExec(["bun", "run", "browsers:install"])
      .withExec(["bun", "run", "check"])
      .stdout()
  }

  @func()
  async publish(source: Directory, registryToken: Secret, revision: string): Promise<string> {
    return source
      .dockerBuild({ platform: "linux/amd64" })
      .withLabel("org.opencontainers.image.revision", revision)
      .withRegistryAuth("gitea.sthloc.vip", "sth", registryToken)
      .publish(`gitea.sthloc.vip/sth/habits:${revision}`)
  }

  @func()
  async deploy(source: Directory, registryToken: Secret, image: string, revision: string): Promise<string> {
    return dag
      .container()
      .from("alpine:3.22")
      .withExec(["apk", "add", "--no-cache", "git", "python3", "bash"])
      .withDirectory("/app/scripts", source.directory("scripts"))
      .withSecretVariable("GITEA_TOKEN", registryToken)
      .withEnvVariable("HABITS_IMAGE", image)
      .withEnvVariable("HABITS_REVISION", revision)
      .withEnvVariable("GIT_TERMINAL_PROMPT", "0")
      .withEnvVariable("GIT_EDITOR", "true")
      .withEnvVariable("PAGER", "cat")
      .withExec(["bash", "/app/scripts/ci/reconcile"])
      .stdout()
  }
}
