"""Build the code-review-graph for EverShift project."""
import sys
import os

# Fix the eval __init__ import issue by patching the path
repo_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
skills_root = os.path.join(repo_root, ".Skills", "code-review-graph-main")

# Add the skills root to path so code_review_graph is importable
if skills_root not in sys.path:
    sys.path.insert(0, skills_root)

# Patch: prevent eval/__init__.py from importing reporter at top level
import importlib
# Direct import of the modules we need, bypassing __init__
from code_review_graph.graph import GraphStore
from code_review_graph.incremental import full_build, get_db_path
from pathlib import Path

repo = Path(repo_root)
db_path = get_db_path(repo)
store = GraphStore(db_path)

try:
    result = full_build(repo, store)
    print(f"Full build: {result['files_parsed']} files, {result['total_nodes']} nodes, {result['total_edges']} edges")
    if result.get("errors"):
        print(f"Errors: {len(result['errors'])}")
finally:
    store.close()

print("Code review graph built successfully!")
print(f"Database: {db_path}")
