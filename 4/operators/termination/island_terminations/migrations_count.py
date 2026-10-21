from core.interface import IslandTerminationStrategy


class MigrationsCountTermination(IslandTerminationStrategy):
    def __init__(self, migrations_count: int):
        self.migrations_count = migrations_count

    def should_terminate(self, snapshots, step_idx):
        return step_idx + 1 >= self.migrations_count

    def get_termination_text(self, snapshots, step_idx):
        return f"Выполнено заданное число миграций ({self.migrations_count})"
