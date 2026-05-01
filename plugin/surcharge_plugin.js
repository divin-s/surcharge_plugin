var surchargeCtrl = [
  "ModelEvent",
  "$stateParams",
  "$uibModal",
  "$http",
  "Toast",
  function (ModelEvent, $stateParams, $uibModal, $http, Toast) {
    var surcharge = 5;
    var surcharge_alu = "000005";
    var allowed_groups = ["ADMIN", "STORE MANAGER"];

    function getSessionData() {
      return JSON.parse(sessionStorage.getItem("session"));
    }

    function isUserInAllowedGroup(usergroupuser) {
      for (var i = 0; i < usergroupuser.length; i++) {
        if (allowed_groups.indexOf(usergroupuser[i].usergroupname) !== -1) {
          return true;
        }
      }
      return false;
    }

    function checkUserGroup(employeesid) {
      return $http
        .get("/api/common/employee/" + employeesid + "?cols=usergroupuser.*")
        .then(function (response) {
          var usergroupuser = response.data.data[0].usergroupuser;
          return isUserInAllowedGroup(usergroupuser);
        });
    }

    function applySurcharge(
      doc_sid,
      item_sid,
      row_version,
      transaction_total_amt,
    ) {
      var amt = transaction_total_amt * (surcharge / 100);
      return $http
        .put(
          "/v1/rest/document/" +
            doc_sid +
            "/item/" +
            item_sid +
            "?filter=row_version,eq," +
            row_version,
          [
            {
              original_price: amt,
              manual_disc_value: amt,
              manual_disc_type: 0,
              manual_disc_reason: "Surcharge",
            },
          ],
        )
        .then(function () {
          Toast.Success("Success", "Surcharge applied successfully");
        })
        .catch(function () {
          Toast.Error("Error", "Failed to apply surcharge");
        });
    }

    function deleteItem(doc_sid, item_sid) {
      return $http
        .delete("/v1/rest/document/" + doc_sid + "/item/" + item_sid)
        .catch(function () {
          Toast.Error("Error", "Failed to delete item");
        });
    }

    function authenticateAndAuthorize(username, password) {
      return $http
        .get("/v1/rest/auth", {
          headers: { "Auth-Session": undefined },
        })
        .then(function (response) {
          var authNonce = response.headers("Auth-Nonce");
          var authNonceResponse = (Math.trunc(authNonce / 13) % 99999) * 17;

          return $http.get(
            "/v1/rest/auth?usr=" +
              encodeURIComponent(username) +
              "&pwd=" +
              encodeURIComponent(password),
            {
              headers: {
                "Auth-Session": undefined,
                "Auth-Nonce": authNonce,
                "Auth-Nonce-Response": authNonceResponse,
              },
            },
          );
        })
        .then(
          function () {},
          function (error) {
            if (error.status === 401) {
              Toast.Error("Error", "Invalid credentials");
            }
            return Promise.reject();
          },
        )
        .then(function () {
          var sessionData = getSessionData();
          return $http.get(
            "/api/common/employeelist?filter=(username,eq," +
              encodeURIComponent(username.toUpperCase()) +
              ")AND(active,eq,true)AND(internal,eq,false)AND(sbssid,eq," +
              sessionData.subsidiarysid +
              ")&cols=sid",
          );
        })
        .then(function (response) {
          var overrideEmployeeSid = response.data.data[0].sid;
          return checkUserGroup(overrideEmployeeSid);
        })
        .then(function (isAuthorized) {
          if (!isAuthorized) {
            Toast.Error("Error", "User not authorized");
            return Promise.reject();
          }
        });
    }

    function openOverrideModal(
      doc_sid,
      item_sid,
      row_version,
      transaction_total_amt,
    ) {
      var modalInstance = $uibModal.open({
        templateUrl: "customizations/plugins/override-modal.html",
        backdrop: "static",
        keyboard: false,
        controller: [
          "$scope",
          "$uibModalInstance",
          function ($scope, $uibModalInstance) {
            $scope.credentials = { username: "", password: "" };
            $scope.loading = false;

            $scope.override = function () {
              $scope.loading = true;
              authenticateAndAuthorize(
                $scope.credentials.username,
                $scope.credentials.password,
              )
                .then(function () {
                  return applySurcharge(
                    doc_sid,
                    item_sid,
                    row_version,
                    transaction_total_amt,
                  );
                })
                .then(function () {
                  $uibModalInstance.close();
                })
                .catch(function () {
                  $scope.loading = false;
                });
            };

            $scope.cancel = function () {
              deleteItem(doc_sid, item_sid).then(function () {
                $uibModalInstance.dismiss("cancel");
              });
            };
          },
        ],
      });

      return modalInstance.result.catch(function () {});
    }

    var handlerAfter = function ($q, item) {
      var d = $q.defer();
      var sessionData = getSessionData();
      var employeesid = sessionData.employeesid;
      var doc_sid = $stateParams.document_sid;
      var curr_doc_item_sid = item.sid;
      var curr_doc_rw = item.row_version;

      if (item.alu === surcharge_alu) {
        $http
          .get(
            "/v1/rest/document/" +
              doc_sid +
              "?cols=transaction_total_amt,item.sid,item.alu",
          )
          .then(function (response) {
            var items = response.data[0].items || [];
            var existingSurcharge = false;
            for (var i = 0; i < items.length; i++) {
              if (
                items[i].alu === surcharge_alu &&
                items[i].sid !== curr_doc_item_sid
              ) {
                existingSurcharge = true;
                break;
              }
            }
            if (existingSurcharge) {
              Toast.Error(
                "Error",
                "Surcharge already exists in this transaction.",
              );
              return deleteItem(doc_sid, curr_doc_item_sid);
            }
            var transaction_total_amt = response.data[0].transaction_total_amt;
            return checkUserGroup(employeesid).then(function (isAuthorized) {
              if (isAuthorized) {
                return applySurcharge(
                  doc_sid,
                  curr_doc_item_sid,
                  curr_doc_rw,
                  transaction_total_amt,
                );
              } else {
                return openOverrideModal(
                  doc_sid,
                  curr_doc_item_sid,
                  curr_doc_rw,
                  transaction_total_amt,
                );
              }
            });
          })
          .then(function () {
            d.resolve();
          })
          .catch(function (error) {
            console.log("Error in surcharge plugin: ", error);
            Toast.Error("Error", "Error processing surcharge");
            d.resolve();
          });
      } else {
        d.resolve();
      }

      return d.promise;
    };

    ModelEvent.addListener("item", "onAfterInsert", handlerAfter);
  },
];
ConfigurationManager.addHandler(surchargeCtrl);
