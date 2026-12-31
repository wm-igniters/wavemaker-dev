# Example: services from the project source (ngSkill, runtime 12.1.3) ✓ validated

Inputs: `~/Downloads/ngSkill-angular-app` (Angular export) and `~/Downloads/ngSkill` (WaveMaker project source, sibling).
The export's `app-servicedefs.json` was empty (`{ "serviceDefs" : { } }`) although page `employee` has a ServiceVariable
`getUsers` → `UserController_getUser`. The `hrdb` DB service in the project source has 52 operations.

```bash
S=<skill>/scripts
node $S/wm-services.mjs --app . locate                       # → ../ngSkill  [found via sibling]
node $S/wm-services.mjs --app . list --service hrdb          # 52 ops, 0 in servicedefs; employee.getUsers → missing
node $S/wm-services.mjs --app . servicedefs --used --write   # +UserController_getUser
node $S/wm-services.mjs --app . client --service hrdb --write
node $S/wm-services.mjs --app . bind --component employee --service hrdb \
     --op findEmployees --var employeeList --args '[{"size":50,"sort":"firstname asc"}]' --widget getUserList1 --write
# plus one label added by hand (wm-transpile) to show getUsers:
#   <wm-label name="currentUserLabel" class="h4" caption="bind:'User #1 (ServiceVariable getUsers): ' + Variables.getUsers.dataSet.username">
node $S/wm-expressions.mjs --app . --component employee --write   # 3 new expressions
node $S/wm-inspect.mjs --app .                                    # servicedef warning gone, 0 errors
npx ng build --configuration production                           # exit 0
```

Files: `hrdb.service.ts` (generated client, unchanged), `app-changes.diff` (every other change in the app),
`screenshot.png` (built app against a mock backend).

Runtime evidence (headless Chrome, mock `/services/hrdb/**`, `deployUrl` meta added to `dist/index.html`):

| Check | Result |
|---|---|
| `GET /services/hrdb/User/1` from ServiceVariable `getUsers` after `servicedefs --used` | sent; label shows `admin.user` |
| same build with the original empty servicedefs | console `Metadata missing for "getUsers"`, no request |
| `Page.loadEmployeeList()` from `onReady` → `GET /services/hrdb/Employee?size=50&sort=firstname%20asc` | Spring page → `content` (3 rows) rendered in the existing list `getUserList1` |
| `countEmployees({q})` | `GET …/Employee/count?q=role%20=%20'user'` → `3` |
| `createEmployee(body)` | `POST …/Employee`, `application/json` body |
| `filterEmployees({q,page,size})` | `POST …/Employee/filter`, `application/x-www-form-urlencoded` body `q=…&page=1&size=20` |
| `patchEmployee(2, {role})` | `PATCH …/Employee/2`, JSON body |
| built `index.html` without `deployUrl` | servicedefs requested from `/services/servicedefs` (backend); 404 → blank page |
