#!/usr/bin/env python3
"""Initialize an empty Cortex local-memory SQLite database."""
import os
from engine import Memory

path = os.environ.get("CORTEX_MEMORY_DB", "/data/memory.sqlite")
memory = Memory(path, create=True)
memory.close()
print("Cortex memory database initialized.")
