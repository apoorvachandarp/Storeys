Copy of https://github.com/johnfactotum/foliate-js at 78914aef4466eb960965702401634c2cb348e9b1 (MIT).

Changes, each marked PATCHED in paginator.js:
1. `View.render` ignores a resize that arrives while the next section is loading.
2. `Paginator.destroy` stops its resize watcher, and is safe before the first page appears.
3. `#afterScroll` does nothing once the book has been closed.
4. `View.expand` does nothing once its section has been replaced.
5. `getBackground` returns nothing once its section has been replaced.
6. A sliding page takes 230 ms instead of 300.
