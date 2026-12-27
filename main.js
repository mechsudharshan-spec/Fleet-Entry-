import QRCode from 'qrcode';


/*!
  * imin-printer v1.4.0
  * (c) 2022 archiesong
  * @license MIT
  */
const IminPrinter = (function () {
  'use strict';

  var _Vue;
  var install = function (Vue) {
    if (install.installed && _Vue === Vue) { return }
    install.installed = true;
    _Vue = Vue;

    var isDef = function (v) { return v !== void 0; };
    var registerInstance = function (vm, callVal) {
      var i = vm.$options._parentVnode;
      if (
        isDef(i) &&
        isDef((i = i.data)) &&
        isDef((i = i.registerPrinterInstance))
      ) {
        i(vm, callVal);
      }
    };
    Vue.mixin({
      beforeCreate: function beforeCreate() {
        if (!this.print) { this.print = {}; }
        if (isDef(this.$options.printer)) {
          this._printerRoot = this;
          this._printer = this.$options.printer;
        } else {
          this._printerRoot = (this.$parent && this.$parent._printerRoot) || this;
        }
        registerInstance(this, this);
      },
      destroyed: function destroyed() {
        registerInstance(this, void 0);
      },
    });
    Object.defineProperty(Vue.prototype, '$printer', {
      get: function get () {
        return this._printerRoot._printer
      }
    });
  };

  /*  */
  function assert (condition, message) {
    if (!condition) {
      throw new Error(("[imin-printer] " + message))
    }
  }

  function warn (condition, message) {
    if (!condition) {
      typeof console !== void 0 && console.warn(("[imin-printer] " + message));
    }
  }

  var PrinterType;
  (function (PrinterType) {
      PrinterType["USB"] = "USB";
      PrinterType["SPI"] = "SPI";
      PrinterType["Bluetooth"] = "Bluetooth";
  })(PrinterType || (PrinterType = {}));
  var PrinterStatus;
  (function (PrinterStatus) {
      PrinterStatus["NORMAL"] = "0";
      PrinterStatus["OPEN"] = "3";
      PrinterStatus["NOPAPERFEED"] = "7";
      PrinterStatus["PAPERRUNNINGOUT"] = "8";
      PrinterStatus["NOTCONNECTED"] = "-1";
      PrinterStatus["NOTPOWEREDON"] = "1";
      PrinterStatus["OTHERERRORS"] = "99";
  })(PrinterStatus || (PrinterStatus = {}));
  var TCPConnectProtocol;
  (function (TCPConnectProtocol) {
      TCPConnectProtocol["WEBSOCKET_WS"] = "ws://";
      TCPConnectProtocol["WEBSOCKET_WSS"] = "wss://";
      TCPConnectProtocol["HTTP"] = "http://";
      TCPConnectProtocol["HTTPS"] = "https://";
  })(TCPConnectProtocol || (TCPConnectProtocol = {}));
  var TCPConnectPrefix;
  (function (TCPConnectPrefix) {
      TCPConnectPrefix["WEBSOCKET"] = "/websocket";
      TCPConnectPrefix["HTTP"] = "/upload";
  })(TCPConnectPrefix || (TCPConnectPrefix = {}));

  /*  */
  var stringify = function (value) {
    return JSON.stringify(value)
  };
  var parse = function (value) {
    return JSON.parse(value)
  };

  var dataURItoBlob = function (base64Data) {
    var byteString = '';
    if (base64Data.split(',')[0].indexOf('base64') >= 0)
      { byteString = atob(base64Data.split(',')[1]); }
    else { byteString = decodeURIComponent(base64Data.split(',')[1]); }
    var mimeString = base64Data.split(',')[0].split(':')[1].split(';')[0];
    var ia = new Uint8Array(byteString.length);
    for (var i = 0; i < byteString.length; i++) {
      ia[i] = byteString.charCodeAt(i);
    }
    return new Blob([ia], {
      type: mimeString,
    })
  };

  var compressImg = function (source, mime) {
    var canvas = document.createElement('canvas');
    var context = canvas.getContext('2d');
    var originWidth = source.width;
    var originHeight = source.height;
    canvas.width = originWidth;
    canvas.height = originHeight;
    context.clearRect(0, 0, originWidth, originHeight);
    context.drawImage(source, 0, 0, originWidth, originHeight);
    return canvas.toDataURL(mime || 'image/png')
  };

  var getPrinterStatusText = function (key) {
    switch (key.toString()) {
      case '0':
        return 'The printer is normal'
      case '3':
        return 'Print head open'
      case '7':
        return 'No Paper Feed'
      case '8':
        return 'Paper Running Out'
      case '99':
        return 'Other errors'
      default:
        return 'The printer is not connected or powered on'
    }
  };

  /*  */
  var inBrowser = typeof window !== 'undefined';

  /*  */
  var PrinterWebSocket = function PrinterWebSocket(address) {
    this.address = address || '127.0.0.1';
    this.port = 8081;
    this.protocol = TCPConnectProtocol.WEBSOCKET_WS;
    this.prefix = TCPConnectPrefix.WEBSOCKET;
    this.isLock = false;
    this.heart_time = 3000;
    this.check_time = 3000;
    this.lock_time = 4000;
    this.callback = function () {
    };
  };
  PrinterWebSocket.prototype.connect = function connect () {
      var this$1$1 = this;

    return new Promise(function (resolve, reject) {
      var settled = false;
      var connectTimeout = setTimeout(function () {
        if (!settled) { settled = true; resolve(false); }
      }, 5000);
      var Socket = window.MozWebSocket || window.WebSocket;
      if (!Socket) { settled = true; clearTimeout(connectTimeout); reject(assert(Socket, 'Browser does not support Websocket!')); }
      try {
        var ws = new Socket(
          ("" + (this$1$1.protocol) + (this$1$1.address) + ":" + (this$1$1.port) + (this$1$1.prefix))
        );
        ws.onopen = function (e) {
          if (settled) { return; }
          settled = true;
          clearTimeout(connectTimeout);
          this$1$1.heartCheck();
          if (ws.readyState === ws.OPEN) {
            resolve(true);
          } else {
            resolve(false);
          }
        };
        ws.onclose = function (e) {
          if (!settled) { settled = true; clearTimeout(connectTimeout); resolve(false); }
          this$1$1.reconnect();
        };
        ws.onerror = function () {
          if (!settled) { settled = true; clearTimeout(connectTimeout); resolve(false); }
          this$1$1.reconnect();
        };
        ws.onmessage = function (e) {
          if (
            e.data === 'request' || (typeof e.data !== 'string' &&
            parse(e.data) &&
            parse(e.data).data &&
            parse(e.data).data.text === 'ping')
          ) {
            this$1$1.heartCheck();
          } else {
            this$1$1.callback(parse(e.data));
          }
        };
        this$1$1.ws = ws;
      } catch (error) {
        this$1$1.reconnect();
        reject(error);
      }
    })
  };
  PrinterWebSocket.prototype.sendParameter = function sendParameter (
    text,
    type,
    value,
    labelData,
    object
  ) {
    return stringify({
      data: Object.assign(
        {},
        {
          text: text !== undefined ? text : '',
          value: value !== undefined ? value : -1,
          labelData: labelData !== undefined ? labelData : {}
        },
        object ? object : {}
      ),
      type: type !== undefined ? type : 0,
    })
  };
  PrinterWebSocket.prototype.heartCheck = function heartCheck () {
      var this$1$1 = this;

    this.h_timer && clearTimeout(this.h_timer);
    this.c_timer && clearTimeout(this.c_timer);
    this.h_timer = setTimeout(function () {
      this$1$1.send(this$1$1.sendParameter('ping'));
      this$1$1.c_timer = setTimeout(function () {
        if (this$1$1.ws.readyState !== 1) {
          this$1$1.close();
        }
      }, this$1$1.check_time);
    }, this.heart_time);
  };
  PrinterWebSocket.prototype.reconnect = function reconnect () {
      var this$1$1 = this;

    if (this.isLock) { return }
    this.isLock = true;
    this.l_timer && clearTimeout(this.l_timer);
    this.l_timer = setTimeout(function () {
      this$1$1.connect();
      this$1$1.isLock = false;
    }, this.lock_time);
  };
  PrinterWebSocket.prototype.send = function send (message) {
    this.ws.send(message);
  };
  PrinterWebSocket.prototype.close = function close () {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  };

  var PrinterWebSocket$1 = PrinterWebSocket;

  /*  */
  var IminPrinter = /*@__PURE__*/(function (PrinterWebSocket) {
    function IminPrinter(url) {
      {
        warn(
          this instanceof IminPrinter,
          "Printer must be called with the new operator."
        );
      }
      PrinterWebSocket.call(this, url);
      IminPrinter.connect_type = PrinterType.SPI;
    }

    if ( PrinterWebSocket ) IminPrinter.__proto__ = PrinterWebSocket;
    IminPrinter.prototype = Object.create( PrinterWebSocket && PrinterWebSocket.prototype );
    IminPrinter.prototype.constructor = IminPrinter;
    /**
     * Initialize the printer
     * @param {string} connectType   example: USB | SPI | Bluetooth
     */
    IminPrinter.prototype.initPrinter = function initPrinter (
      connectType
    ) {
      if ( connectType === void 0 ) connectType = PrinterType.SPI;

      this.connect_type = connectType;
      this.send(this.sendParameter(connectType, 1));
    };
    /**
     * Get printer status
     * @param { string  } connectType  example: USB | SPI | Bluetooth
     */
    IminPrinter.prototype.getPrinterStatus = function getPrinterStatus (connectType) {
      var this$1$1 = this;
      if ( connectType === void 0 ) connectType = PrinterType.SPI;

      return new Promise(function (resolve) {
        this$1$1.connect_type = connectType;
        this$1$1.send(this$1$1.sendParameter(connectType, 2));
        this$1$1.callback = function (data) {
          if (data.type === 2) {
            resolve(
              Object.assign({}, data.data, {
                text: getPrinterStatusText(data.data.value),
              })
            );
          }
        };
      })
    };
    /**
     * Print and feed paper
     */
    IminPrinter.prototype.printAndLineFeed = function printAndLineFeed () {
      this.send(this.sendParameter('', 3));
    };
    /**
     * Print blank lines
     * @param {number} height  example: 0-255
     */
    IminPrinter.prototype.printAndFeedPaper = function printAndFeedPaper (height) {
      this.send(
        this.sendParameter('', 4, height <= 0 ? 0 : height >= 255 ? 255 : height)
      );
    };
    /**
     * Cutter (paper cutting) correlation
     */
    IminPrinter.prototype.partialCut = function partialCut () {
      this.send(this.sendParameter('', 5));
    };
      /**
     * Cutter (paper cutting) correlation
     */
      IminPrinter.prototype.partialCutPaper = function partialCutPaper () {
        this.send(this.sendParameter('', 5));
      };
    /**
     * Set text alignment
     * @param {number} alignment  example: 0 = left / 1 = center / 2 = right / default = 0
     */
    IminPrinter.prototype.setAlignment = function setAlignment (alignment) {
      this.send(
        this.sendParameter(
          '',
          6,
          alignment <= 0 ? 0 : alignment >= 2 ? 2 : alignment
        )
      );
    };
    /**
     * Set text size
     * @param {number} size   example: 28
     */
    IminPrinter.prototype.setTextSize = function setTextSize (size) {
      this.send(this.sendParameter('', 7, size));
    };
    /**
     * Set font
     * @param {number} typeface
     */
    IminPrinter.prototype.setTextTypeface = function setTextTypeface (typeface) {
      this.send(this.sendParameter('', 8, typeface));
    };
    /**
     * Set font style
     * @param {number} style  example: NORMAL = 0 BOLD = 1 ITALIC = 2 BOLD_ITALIC = 3
     */
    IminPrinter.prototype.setTextStyle = function setTextStyle (style) {
      this.send(
        this.sendParameter('', 9, style <= 0 ? 0 : style >= 3 ? 3 : style)
      );
    };
    /**
     * Set line spacing
     * @param {string} space
     */
    IminPrinter.prototype.setTextLineSpacing = function setTextLineSpacing (space) {
      this.send(this.sendParameter('', 10, space));
    };
    /**
     * Set print width
     * @param {number} width
     */
    IminPrinter.prototype.setTextWidth = function setTextWidth (width) {
      this.send(
        this.sendParameter('', 11, width <= 0 ? 0 : width >= 576 ? 576 : width)
      );
    };
    /**
     * Print text
     * @param {string} text
     * @param {number} type
     */
    IminPrinter.prototype.printText = function printText (text, type) {
      this.send(
        this.sendParameter(
          type !== void 0 && !type && text.charAt(text.length - 2) === '\n'
            ? text.slice(0, text.length - 1) + '\n'
            : (type !== void 0 ? text : text + '\n'),
          type !== void 0 ? 13 : 12,
          type !== void 0 ? (type <= 0 ? 0 : type >= 2 ? 2 : type) : void 0
        )
      );
  
    };
    /**
     * Print a row of the table (not support Arabic)
     * @param {Array} colTextArr
     * @param {Array} colWidthArr
     * @param {Array} colAlign
     * @param {number} width
     * @param {Array} size
     */
    IminPrinter.prototype.printColumnsText = function printColumnsText (
      colTextArr,
      colWidthArr,
      colAlignArr,
      size,
      width
    ) {
      this.send(
        this.sendParameter('', 14, width < 0 ? 0 : width > 576 ? 576 : width, void 0, {
          colTextArr: colTextArr,
          colWidthArr: colWidthArr,
          colAlign: colAlignArr.map(function (item) {
            return item <= 0 ? 0 : item >= 2 ? 2 : item
          }),
          size: size,
        })
      );
    };
    /**
     * Set barcode width
     * @param {number} width
     */
    IminPrinter.prototype.setBarCodeWidth = function setBarCodeWidth (width) {
      this.send(
        this.sendParameter(
          '',
          15,
          width !== void 0 ? (width <= 1 ? 1 : width >= 6 ? 6 : width) : 3
        )
      );
    };
    /**
     * Set the height of the barcode
     * @param {number} height
     */
    IminPrinter.prototype.setBarCodeHeight = function setBarCodeHeight (height) {
      this.send(
        this.sendParameter('', 16, height <= 1 ? 1 : height >= 255 ? 255 : height)
      );
    };
    /**
     * When printing barcodes, select the printing position for HRI characters
     * @param {number} position
     */
    IminPrinter.prototype.setBarCodeContentPrintPos = function setBarCodeContentPrintPos (position) {
      this.send(
        this.sendParameter(
          '',
          17,
          position <= 0 ? 0 : position >= 3 ? 3 : position
        )
      );
    };
    /**
     * Print barcode
     * @param {number} barCodeType
     * @param {string} barCodeContent
     * @param {number} alignmentMode
     */
    IminPrinter.prototype.printBarCode = function printBarCode (
      barCodeType,
      barCodeContent,
      alignmentMode
    ) {
      this.send(
        this.sendParameter(
          barCodeContent,
          alignmentMode !== void 0 ? 19 : 18,
          barCodeType <= 0 ? 0 : barCodeType >= 6 ? 6 : barCodeType,
          void 0,
          alignmentMode !== void 0
            ? {
                alignmentMode:
                  alignmentMode <= 0 ? 0 : alignmentMode >= 2 ? 2 : alignmentMode,
              }
            : {}
        )
      );
    };
    /**
     * Set the size of the QR code
     * @param {number} level
     */
    IminPrinter.prototype.setQrCodeSize = function setQrCodeSize (level) {
      this.send(
        this.sendParameter('', 20, level <= 1 ? 1 : level >= 9 ? 9 : level)
      );
    };
    /**
     * Set QR code error correction
     * @param {number} level
     */
    IminPrinter.prototype.setQrCodeErrorCorrectionLev = function setQrCodeErrorCorrectionLev (level) {
      this.send(
        this.sendParameter('', 21, level <= 48 ? 48 : level >= 51 ? 51 : level)
      );
    };
    /**
     * Set left margin of barcode and QR code
     * @param {number} marginValue
     */
    IminPrinter.prototype.setLeftMargin = function setLeftMargin (marginValue) {
      this.send(
        this.sendParameter(
          '',
          22,
          marginValue <= 0 ? 0 : marginValue >= 576 ? 576 : marginValue
        )
      );
    };
    /**
     * Printer QR code
     * @param {string} qrStr
     * @param {number} alignmentMode
     */
    IminPrinter.prototype.printQrCode = function printQrCode (qrStr, alignmentMode) {
      this.send(
        this.sendParameter(
          qrStr,
          alignmentMode !== void 0 ? 24 : 23,
          alignmentMode !== void 0
            ? alignmentMode <= 0
              ? 0
              : alignmentMode >= 2
              ? 2
              : alignmentMode
            : void 0
        )
      );
    };
    /**
     * Set paper specifications
     * @param {number} style
     */
    IminPrinter.prototype.setPageFormat = function setPageFormat (style) {
      this.send(
        this.sendParameter('', 25, style >= 1 ? 1 : 0)
      );
    };
    /**
     *  Open cash box
     */
    IminPrinter.prototype.openCashBox = function openCashBox () {
      this.send(this.sendParameter('', 100));
    };

    /**
     *  print single image
     * @param {string} bitmap
     * @param {number} alignmentMode
     */
    IminPrinter.prototype.printSingleBitmap = async function printSingleBitmap(bitmap, alignmentMode) {
      var this$1$1 = this;
    
      return new Promise(async (resolve, reject) => {
        var image = new Image();
        var regex = /^\s*data:([a-z]+\/[a-z0-9-+.]+(;[a-z-]+=[a-z0-9-]+)?)?(;base64)?,([a-z0-9!$&',()*+;=\-._~:@\/?%\s]*?)\s*$/i;
        if (!regex.test(bitmap)) {
          image.crossOrigin = '*';
          image.src = bitmap + "?v=" + (new Date().getTime());
        } else {
          image.src = bitmap;
        }
    
        image.onload = async function () {
          try {
            var formData = new FormData();
            formData.append(
              'file',
              dataURItoBlob(compressImg(image, dataURItoBlob(bitmap).type))
            );
    
            const response = await fetch(
              `${TCPConnectProtocol.HTTP}${this$1$1.address}:${this$1$1.port}${TCPConnectPrefix.HTTP}`,
              {
                method: 'POST',
                body: formData
              }
            );
    
            if (response.ok) {
              const resultValue = await response.text();
              if (resultValue) {
                await this$1$1.send(
                  this$1$1.sendParameter(
                    '',
                    alignmentMode !== void 0 ? 27 : 26,
                    alignmentMode !== void 0 ? alignmentMode : void 0
                  )
                );

                let hasBeenCalled = false;
                if (!hasBeenCalled) {
                  hasBeenCalled = true; 
                  resolve(1);
                }
              } else {
                reject(new Error("No response data"));
              }
            } else {
              reject(new Error(`Request failed with status: ${response.status}`));
            }
          } catch (error) {
            reject(new Error(`Network request failed: ${error.message}`));
          }
        };
    
        image.onerror = function () {
          reject(new Error("Failed to load image"));
        };
      });
    };
    
    IminPrinter.prototype.partialCut = function partialCut () {
      this.send(this.sendParameter('', 5));
    };
    /**
     * set double QR size
     * @param { number} size
     */
    IminPrinter.prototype.setDoubleQRSize = function setDoubleQRSize (size) {
      this.send(this.sendParameter('', 28, size));
    };
    /**
     * set double QR1 level
     * @param {number} level
     */
    IminPrinter.prototype.setDoubleQR1Level = function setDoubleQR1Level (level) {
      this.send(this.sendParameter('', 29, level));
    };
    /**
     * set double QR1 margin left
     * @param {number} marginValue
     */
    IminPrinter.prototype.setDoubleQR1MarginLeft = function setDoubleQR1MarginLeft (marginValue) {
      this.send(this.sendParameter('', 31, marginValue));
    };
    /**
     * set double QR1 version
     * @param {number} version
     */
    IminPrinter.prototype.setDoubleQR1Version = function setDoubleQR1Version (version) {
      this.send(this.sendParameter('', 33, version));
    };
    /**
     * set double QR2 level
     * @param {number} level
     */
    IminPrinter.prototype.setDoubleQR2Level = function setDoubleQR2Level (level) {
      this.send(this.sendParameter('', 30, level));
    };
    /**
     * set double QR2 margin left
     * @param {number} marginValue
     */
    IminPrinter.prototype.setDoubleQR2MarginLeft = function setDoubleQR2MarginLeft (marginValue) {
      this.send(this.sendParameter('', 32, marginValue));
    };
    /**
     * set double QR2 version
     * @param {number} version
     */
    IminPrinter.prototype.setDoubleQR2Version = function setDoubleQR2Version (version) {
      this.send(this.sendParameter('', 34, version));
    };
    /**
     * print double QR
     * @param {Array} colTextArr
     */
    IminPrinter.prototype.printDoubleQR = function printDoubleQR (colTextArr) {
      this.send(
        this.sendParameter('', 35, void 0, void 0, {
          colTextArr: colTextArr,
        })
      );
    };

    /**
     * Get printer paper distance
     */
    IminPrinter.prototype.getPrinterPaperDistance = function getPrinterPaperDistance () {
      var this$1$1 = this;
      return new Promise(function (resolve) {
        this$1$1.send(this$1$1.sendParameter('', 90));
        this$1$1.callback = function (data) {
          console.log('getPrinterPaperDistance callback:', JSON.stringify(data));
          resolve(data.data);
        };
      })
    };

    /**
     * Get printer cut times
     */
    IminPrinter.prototype.getPrinterCutTimes = function getPrinterCutTimes () {
      var this$1$1 = this;
      return new Promise(function (resolve) {
        this$1$1.send(this$1$1.sendParameter('', 91));
        this$1$1.callback = function (data) {
          console.log('getPrinterCutTimes callback:', JSON.stringify(data));
          resolve(data.data);
        };
      })
    };

    /**
     * labelInitCanvas
     * @param {Object} labelData
     */ 
    IminPrinter.prototype.labelInitCanvas = function labelInitCanvas (labelData) {
      this.send(
        this.sendParameter('', 200, void 0, labelData)
      )
    };

    /**
     * labelAddText
     * @param {Object} labelData
     */ 
    IminPrinter.prototype.labelAddText = function labelAddText (labelData) {
      this.send(
        this.sendParameter('', 201, void 0, labelData)
      )
    };

    /**
     * labelAddBarCod
     * @param {Object} labelData
     */ 
    IminPrinter.prototype.labelAddBarCod = function labelAddBarCod (labelData) {
      this.send(
        this.sendParameter('', 202, void 0, labelData)
      )
    };

    /**
     * labelAddQrCode
     * @param {Object} labelData
     */ 
    IminPrinter.prototype.labelAddQrCode = function labelAddQrCode (labelData) {
      this.send(
        this.sendParameter('', 203, void 0, labelData)
      )
    };

      /**
     * labelAddBitmap
     * @param {Object} labelData
     */ 
      IminPrinter.prototype.labelAddBitmap = function labelAddBitmap (bitmap, labelData) {

        var this$1$1 = this;
    
      return new Promise((resolve, reject) => {
        var image = new Image();
        var regex = /^\s*data:([a-z]+\/[a-z0-9-+.]+(;[a-z-]+=[a-z0-9-]+)?)?(;base64)?,([a-z0-9!$&',()*+;=\-._~:@\/?%\s]*?)\s*$/i;
        if (!regex.test(bitmap)) {
          image.crossOrigin = '*';
          image.src = bitmap + "?v=" + (new Date().getTime());
        } else {
          image.src = bitmap;
        }
    
        image.onload = function () {
          var formData = new FormData();
          formData.append(
            'file',
            dataURItoBlob(compressImg(image, dataURItoBlob(bitmap).type))
          );
    
          var XHR = null;
          if (window.XMLHttpRequest) {
            XHR = new XMLHttpRequest();
          } else if (window.ActiveXObject) {
            XHR = new ActiveXObject('Microsoft.XMLHTTP');
          } else {
            reject(new Error("XMLHttpRequest is not supported"));
            return;
          }
    
          XHR.open(
            'POST',
            ("" + (TCPConnectProtocol.HTTP) + (this$1$1.address) + ":" + (this$1$1.port) + (TCPConnectPrefix.HTTP))
          );
    
          XHR.onreadystatechange = function () {
            if (XHR.readyState === 4) {
              if (XHR.status === 200) {
                var resultValue = XHR.responseText;
                if (resultValue) {
                  this$1$1.send(
                    this$1$1.sendParameter(
                      '',
                      204,
                      void 0,
                      labelData
                    )
                  );
    
                  this$1$1.callback = (data) => {
                    resolve(data.data.value);
                  };
                } else {
                  reject(new Error("No response data"));
                }
              } else {
                reject(new Error("Request failed with status: " + XHR.status));
              }
              XHR = null;
            }
          };
    
          XHR.send(formData);
        };
    
        image.onerror = function () {
          reject(new Error("Failed to load image"));
        };
      });
      };  

      /**
     * labelAddArea
     * @param {Object} labelData
     */ 
      IminPrinter.prototype.labelAddArea = function labelAddArea (labelData) {
        this.send(
          this.sendParameter('', 205, void 0, labelData)
        )
      }; 

      /**
     * labelPrintCanvas
     * @param {Object} labelData
     */ 
      IminPrinter.prototype.labelPrintCanvas = function labelPrintCanvas (labelData) {
        this.send(
          this.sendParameter('', 206, void 0, labelData)
        )
      }; 

    /**
     * labelLearning
     * @param {Object} labelData
     */ 
          IminPrinter.prototype.labelLearning = function labelLearning (labelData) {
            this.send(
              this.sendParameter('', 207, void 0, labelData)
            )
          }; 

      /**
     * setPrintMode
     * @param {Object} labelData
     */ 
       IminPrinter.prototype.setPrintMode = function setPrintMode (labelData) {
        this.send(
          this.sendParameter('', 208, void 0, labelData)
        )
      }; 
    
    /**
     * getPrintModel
     * @param {Object} labelData
     */ 
          IminPrinter.prototype.getPrintModel = function getPrintModel (labelData) {
            this.send(
              this.sendParameter('', 209, void 0, labelData)
            )
          };  
    /**
     * printLabelBitmap
     * @param {Object} labelData
     */ 
    IminPrinter.prototype.printLabelBitmap = function printLabelBitmap (bitmap, labelData) {

      var this$1$1 = this;
  
    return new Promise((resolve, reject) => {
      var image = new Image();
      var regex = /^\s*data:([a-z]+\/[a-z0-9-+.]+(;[a-z-]+=[a-z0-9-]+)?)?(;base64)?,([a-z0-9!$&',()*+;=\-._~:@\/?%\s]*?)\s*$/i;
      if (!regex.test(bitmap)) {
        image.crossOrigin = '*';
        image.src = bitmap + "?v=" + (new Date().getTime());
      } else {
        image.src = bitmap;
      }
  
      image.onload = function () {
        var formData = new FormData();
        formData.append(
          'file',
          dataURItoBlob(compressImg(image, dataURItoBlob(bitmap).type))
        );
  
        var XHR = null;
        if (window.XMLHttpRequest) {
          XHR = new XMLHttpRequest();
        } else if (window.ActiveXObject) {
          XHR = new ActiveXObject('Microsoft.XMLHTTP');
        } else {
          reject(new Error("XMLHttpRequest is not supported"));
          return;
        }
  
        XHR.open(
          'POST',
          ("" + (TCPConnectProtocol.HTTP) + (this$1$1.address) + ":" + (this$1$1.port) + (TCPConnectPrefix.HTTP))
        );
  
        XHR.onreadystatechange = function () {
          if (XHR.readyState === 4) {
            if (XHR.status === 200) {
              var resultValue = XHR.responseText;
              if (resultValue) {
                this$1$1.send(
                  this$1$1.sendParameter(
                    '',
                    210,
                    void 0,
                    labelData
                  )
                );
  
                this$1$1.callback = (data) => {
                  resolve(data.data.value);
                };
              } else {
                reject(new Error("No response data"));
              }
            } else {
              reject(new Error("Request failed with status: " + XHR.status));
            }
            XHR = null;
          }
        };
  
        XHR.send(formData);
      };
  
      image.onerror = function () {
        reject(new Error("Failed to load image"));
      };
    });
    };  
          


    return IminPrinter;
  }(PrinterWebSocket$1));
  IminPrinter.install = install;
  IminPrinter.version = '1.4.0';
  if (inBrowser && window.Vue) {
    window.Vue.use(IminPrinter);
  }

  return IminPrinter;

})();

const $ = id => document.getElementById(id);

let printer = null;
let ready = false;

async function connectPrinter() {
  if (ready) return true;
  try {
    printer = printer || new IminPrinter();
    if (await printer.connect()) {
      printer.initPrinter(); // iMin official demo maadhiriye
      ready = true;
    }
  } catch (error) {
    alert('3: ' + (error.message || error));
  }
  return ready;
}

connectPrinter();

// =====================================================================
//  Inga irukkura values ah venumna maathikkalaam
// =====================================================================
const SITE_NAME = 'Uthukottai';
const OPERATOR_NAME = '';        // Example: 'Saravanan'  ('' na print aagaadhu)
const VEHICLE_TYPE = 'HSV';
const FOOTER_TEXT = '';          // Example: 'Thank you'   ('' na print aagaadhu)
const PAPER_WIDTH = 384;         // 58mm paper

// ---------------------------------------------------------------------
//  Date / Time / Ticket number
// ---------------------------------------------------------------------
const p2 = n => String(n).padStart(2, '0');

function dateTime(d = new Date()) {
  return `${p2(d.getDate())}-${p2(d.getMonth() + 1)}-${String(d.getFullYear()).slice(-2)} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
}

function dayCode(d = new Date()) {
  return `${String(d.getFullYear()).slice(-2)}${p2(d.getMonth() + 1)}${p2(d.getDate())}`;
}

// Ticket = yyMMdd + vehicle count (ovvoru naalum 001 la irundhu). Example: 261227001
const SEQ_KEY = 'uthukottai-seq';

function peekTicket(d = new Date()) {
  const day = dayCode(d);
  let n = 0;
  try {
    const s = JSON.parse(localStorage.getItem(SEQ_KEY) || '{}');
    if (s.day === day) n = s.n || 0;
  } catch (error) {
    n = 0;
  }
  return { day, n: n + 1, ticket: `${day}${String(n + 1).padStart(3, '0')}` };
}

function commitTicket(t) {
  try {
    localStorage.setItem(SEQ_KEY, JSON.stringify({ day: t.day, n: t.n }));
  } catch (error) {
    console.error(error);
  }
}

// ---------------------------------------------------------------------
//  Bill (picture)
// ---------------------------------------------------------------------
let fontPromise = null;
function loadReceiptFont() {
  if (!fontPromise) {
    fontPromise = new FontFace('ReceiptMono', `url(data:font/ttf;base64,${MONO_FONT_B64})`)
      .load()
      .then(face => {
        document.fonts.add(face);
        return true;
      })
      .catch(error => {
        console.error(error);
        return false;
      });
  }
  return fontPromise;
}

// QR ah integer pixel module la nera varaiyudhu (crisp, scan aagum)
function drawQr(g, text, centerX, y, target) {
  const qr = QRCode.create(text, { errorCorrectionLevel: 'M' });
  const count = qr.modules.size;
  const total = count + 2;
  const scale = Math.max(2, Math.floor(target / total));
  const size = total * scale;
  const x0 = Math.round(centerX - size / 2);
  g.fillStyle = '#ffffff';
  g.fillRect(x0, y, size, size);
  g.fillStyle = '#000000';
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (qr.modules.data[r * count + c]) {
        g.fillRect(x0 + (c + 1) * scale, y + (r + 1) * scale, scale, scale);
      }
    }
  }
  return size;
}

async function buildReceiptImage(ticket, vehicle, time) {
  const hasFont = await loadReceiptFont();
  const W = PAPER_WIDTH;
  const SIDE = 8;
  const MONO = hasFont ? 'ReceiptMono, monospace' : 'monospace';
  const SANS = 'Roboto, "Helvetica Neue", Arial, sans-serif';

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = 1000;
  const g = canvas.getContext('2d');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, W, canvas.height);
  g.textBaseline = 'top';
  g.lineJoin = 'round';

  // Ellam center. Width ku fit aagura varaikkum font size kuraiyum.
  function fitFont(text, size, family, weight) {
    let s = size;
    g.font = `${weight}${s}px ${family}`;
    while (g.measureText(text).width > W - 2 * SIDE && s > 10) {
      s -= 1;
      g.font = `${weight}${s}px ${family}`;
    }
    return s;
  }

  let y = 6;
  function centered(text, size, opts = {}) {
    const family = opts.sans ? SANS : MONO;
    const weight = opts.bold ? 'bold ' : '';
    const s = fitFont(text, size, family, weight);
    const w = g.measureText(text).width;
    g.fillStyle = opts.color || '#000000';
    g.strokeStyle = opts.color || '#000000';
    g.lineWidth = opts.stroke === undefined ? 0.7 : opts.stroke;
    const x = (W - w) / 2;
    if (g.lineWidth > 0) g.strokeText(text, x, y);
    g.fillText(text, x, y);
    y += Math.round(s * 1.18) + (opts.gap || 0);
  }

  // Heading banner: black box, white bold font (Uthukottai + Entry Receipt)
  const titleSize = 36;
  const subSize = 25;
  const bannerH = 12 + Math.round(titleSize * 1.15) + Math.round(subSize * 1.2) + 10;
  g.fillStyle = '#000000';
  g.fillRect(SIDE, y, W - 2 * SIDE, bannerH);
  y += 10;
  centered(SITE_NAME, titleSize, { sans: true, bold: true, color: '#ffffff', stroke: 0.8 });
  centered('Entry Receipt', subSize, { sans: true, bold: true, color: '#ffffff', stroke: 0.5 });
  y = 6 + bannerH + 8;

  if (OPERATOR_NAME) centered(OPERATOR_NAME, 22, { gap: 2 });
  centered('*'.repeat(24), 22);
  centered(`Ticket No #: ${ticket}`, 24, { gap: 2 });
  centered(`Vehicle Type: ${VEHICLE_TYPE}`, 26, { gap: 4 });
  centered(vehicle, 54, { bold: false, stroke: 1.8, gap: 4 });   // vehicle number perusa
  centered(`In: ${time}`, 24, { gap: 8 });

  y += drawQr(g, vehicle, W / 2, y, 250) + 8;

  centered('*'.repeat(24), 22);
  if (FOOTER_TEXT) {
    centered(FOOTER_TEXT, 22);
    centered('*'.repeat(24), 22);
  }
  y += 6;

  const out = document.createElement('canvas');
  out.width = W;
  out.height = y;
  out.getContext('2d').drawImage(canvas, 0, 0);
  return out.toDataURL('image/png');
}

// Picture print aagala na, text print backup
function directPrintText(ticket, vehicle, time) {
  printer.setPageFormat(1);
  printer.setAlignment(1);
  printer.setTextSize(30);
  printer.setTextStyle(1);
  printer.printText(SITE_NAME);
  printer.printText('Entry Receipt');
  printer.setTextStyle(0);
  printer.setTextSize(24);
  printer.printText(`Ticket No #: ${ticket}`);
  printer.printText(`Vehicle Type: ${VEHICLE_TYPE}`);
  printer.setTextSize(40);
  printer.setTextStyle(1);
  printer.printText(vehicle);
  printer.setTextStyle(0);
  printer.setTextSize(24);
  printer.printText(`In: ${time}`);
  printer.setQrCodeSize(9);
  printer.printQrCode(vehicle, 1);
  printer.printAndFeedPaper(30);
}

async function directPrint(ticket, vehicle, time) {
  try {
    const img = await buildReceiptImage(ticket, vehicle, time);
    await printer.printSingleBitmap(img, 1);
    printer.printAndFeedPaper(30);
  } catch (error) {
    console.error(error);
    directPrintText(ticket, vehicle, time);
  }
}

// ---------------------------------------------------------------------
//  Entries (24 mani nerathukku mattum) + Vehicle suggestion memory
// ---------------------------------------------------------------------
const STORE_KEY = 'uthukottai-entries';
const PLATES_KEY = 'uthukottai-plates';
const KEEP_MS = 24 * 60 * 60 * 1000;

function loadEntries() {
  try {
    const all = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
    const cutoff = Date.now() - KEEP_MS;
    const fresh = all.filter(e => e && e.ts > cutoff);
    if (fresh.length !== all.length) {
      localStorage.setItem(STORE_KEY, JSON.stringify(fresh));
    }
    return fresh;
  } catch (error) {
    return [];
  }
}

function saveEntry(entry) {
  try {
    const list = loadEntries();
    list.unshift(entry);
    localStorage.setItem(STORE_KEY, JSON.stringify(list));
  } catch (error) {
    console.error(error);
  }
}

// Munnadi vandha vehicle numbers (suggestion ku mattum, time illa)
function loadPlates() {
  try {
    const list = JSON.parse(localStorage.getItem(PLATES_KEY) || '[]');
    const merged = [...list];
    loadEntries().forEach(e => {
      if (!merged.includes(e.vehicle)) merged.push(e.vehicle);
    });
    return merged;
  } catch (error) {
    return [];
  }
}

function rememberPlate(vehicle) {
  try {
    const list = JSON.parse(localStorage.getItem(PLATES_KEY) || '[]').filter(v => v !== vehicle);
    list.unshift(vehicle);
    localStorage.setItem(PLATES_KEY, JSON.stringify(list.slice(0, 3000)));
  } catch (error) {
    console.error(error);
  }
}

function dateOnly(ts) {
  const d = new Date(ts);
  return `${p2(d.getDate())}-${p2(d.getMonth() + 1)}-${String(d.getFullYear()).slice(-2)}`;
}

function timeAmPm(ts) {
  const d = new Date(ts);
  const h = d.getHours();
  return `${p2(h % 12 || 12)}:${p2(d.getMinutes())} ${h >= 12 ? 'PM' : 'AM'}`;
}

function durationText(ts) {
  const total = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (d > 0) return `${d}d ${h}h ${m}m ${s}s`;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  return `${m}m ${s}s`;
}

function todaysEntries() {
  const today = dateOnly(Date.now());
  return loadEntries().filter(e => dateOnly(e.ts) === today);
}

// ---------------------------------------------------------------------
//  PDF (library illa, nammale thayaar panrom)
// ---------------------------------------------------------------------
function buildPdf(lines) {
  const PAGE_W = 595;
  const PAGE_H = 842;
  const MARGIN = 40;
  const LEAD = 14;
  const perPage = Math.floor((PAGE_H - 2 * MARGIN) / LEAD);
  const esc = t =>
    String(t).replace(/[^\x20-\x7E]/g, '?').replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

  const chunks = [];
  for (let i = 0; i < lines.length; i += perPage) chunks.push(lines.slice(i, i + perPage));
  if (!chunks.length) chunks.push([{ text: 'No data' }]);

  const objs = [];
  const kids = chunks.map((_, i) => `${5 + 2 * i} 0 R`).join(' ');
  objs.push('<< /Type /Catalog /Pages 2 0 R >>');
  objs.push(`<< /Type /Pages /Kids [${kids}] /Count ${chunks.length} >>`);
  objs.push('<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>');
  objs.push('<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>');

  chunks.forEach((chunk, i) => {
    let stream = `BT\n${LEAD} TL\n${MARGIN} ${PAGE_H - MARGIN - 10} Td\n`;
    chunk.forEach(l => {
      stream += `${l.bold ? '/F2 11 Tf' : '/F1 10 Tf'} (${esc(l.text)}) Tj T*\n`;
    });
    stream += 'ET';
    objs.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + 2 * i} 0 R >>`
    );
    objs.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  });

  let out = '%PDF-1.4\n';
  const offsets = [];
  objs.forEach((o, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xrefPos = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach(off => {
    out += `${String(off).padStart(10, '0')} 00000 n \n`;
  });
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  const bytes = new Uint8Array(out.length);
  for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff;
  return bytes;
}

function reportLines(list) {
  const asc = [...list].sort((a, b) => a.ts - b.ts);
  const lines = [
    { text: `${SITE_NAME} - Entry Report`, bold: true },
    { text: `Date : ${dateOnly(Date.now())}` },
    { text: `Total vehicles : ${asc.length}` },
    { text: '' },
    { text: 'No   Date      Time      Vehicle       Ticket', bold: true },
    { text: '-'.repeat(60) }
  ];
  asc.forEach((e, i) => {
    lines.push({
      text: `${String(i + 1).padEnd(4)} ${dateOnly(e.ts)}  ${timeAmPm(e.ts)}  ${String(e.vehicle).padEnd(13)} ${e.ticket}`
    });
  });
  return lines;
}

function downloadPdf() {
  const list = todaysEntries();
  const bytes = buildPdf(reportLines(list));
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${SITE_NAME}-Report-${dayCode()}.pdf`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 15000);
}

// ---------------------------------------------------------------------
//  Screen design (Park EZ maadhiri)
// ---------------------------------------------------------------------
const NAVY = '#172033';
const ORANGE = '#f59e0b';

const PIN_SVG =
  `<svg width="30" height="30" viewBox="0 0 24 24"><path d="M12 2C8 2 5 5 5 9c0 5.2 7 13 7 13s7-7.8 7-13c0-4-3-7-7-7z" fill="${ORANGE}"/><circle cx="12" cy="9" r="2.6" fill="#fff"/></svg>`;
const TRUCK_SVG =
  '<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#6b7280" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="14" rx="2"/><path d="M4 11h16"/><circle cx="8" cy="14.5" r="1"/><circle cx="16" cy="14.5" r="1"/><path d="M6 17v3M18 17v3"/></svg>';
const SEARCH_SVG =
  `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="${ORANGE}" stroke-width="2.4" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg>`;
const EXIT_SVG =
  '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4H5v16h4"/><path d="M20 12H9"/><path d="M13 8l-4 4 4 4"/></svg>';
const ENTRY_SVG =
  '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4h4v16h-4"/><path d="M4 12h11"/><path d="M11 8l4 4-4 4"/></svg>';
const REPORT_SVG =
  '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/><path d="M9 13h7M9 17h7"/></svg>';

const styleEl = document.createElement('style');
styleEl.textContent = `
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
[hidden]{display:none!important}
html,body{height:100%;margin:0}
body{font-family:Roboto,Arial,Helvetica,sans-serif;background:#f7f7f4;color:#1f2937}
#shell{display:flex;flex-direction:column;height:100vh;height:100dvh;max-width:560px;margin:0 auto;background:#f7f7f4;position:relative}
#shell button{width:auto;margin:0;font-family:inherit}
#shell input{width:auto;margin:0;font-family:inherit}
#topbar{background:${NAVY};padding:calc(env(safe-area-inset-top,0px) + 12px) 16px 12px;display:flex;justify-content:center}
.logo{display:flex;align-items:center;gap:8px;color:#fff;font-size:30px;font-weight:700;letter-spacing:.3px}
#pages{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch}
#page-entry{padding:34px 22px}
#shell #vehicle{display:block;width:100%;border:0;border-bottom:1.5px solid #6b7280;background:transparent;font-size:24px;padding:14px 4px;outline:0;border-radius:0;color:#111827;text-transform:uppercase;letter-spacing:1px}
#vehicle::placeholder{color:#6b7280;font-size:19px;letter-spacing:0;text-transform:none}
#vehicle:focus{border-bottom-color:${ORANGE}}
#suggest{background:#fff;border-radius:6px;box-shadow:0 2px 8px rgba(0,0,0,.18);margin-top:6px;overflow:hidden}
#suggest button{display:flex;width:100%;justify-content:space-between;align-items:center;border:0;border-bottom:1px solid #eef0f2;background:#fff;padding:14px 14px;font-size:21px;font-weight:600;color:#111827;text-align:left}
#suggest button:last-child{border-bottom:0}
#suggest button small{font-size:12px;font-weight:400;color:#9ca3af}
#shell #submit{display:block;width:100%;height:54px;margin-top:34px;border:0;border-radius:4px;background:${NAVY};color:#fff;font-size:19px;font-weight:700;letter-spacing:.5px;box-shadow:0 2px 6px rgba(0,0,0,.3)}
#submit:active{opacity:.85}
#submit:disabled{opacity:.6}
#ver{margin-top:26px;text-align:center;color:#b8bdc6;font-size:12px}
#search-row{display:flex;align-items:center;gap:10px;padding:8px 14px;background:#fff;border-bottom:1px solid #e5e7eb;position:sticky;top:0;z-index:2}
#search-box{flex:1;min-width:0;display:flex;align-items:center;gap:8px;border:1.5px solid #cbd5e1;border-radius:8px;padding:0 10px;background:#fff}
#shell #search{flex:1;min-width:0;width:100%;border:0;outline:0;background:transparent;font-size:19px;padding:12px 0;color:#111827}
#search::placeholder{color:#6b7280}
#shell #search-clear{border:0;background:transparent;font-size:20px;color:#6b7280;padding:8px 6px}
#entries-title{text-align:center;color:#d97706;font-size:15px;padding:10px 0 2px}
#entries-hint{text-align:center;color:#9ca3af;font-size:12px;padding:0 0 6px}
.card{background:#fff;padding:12px 16px 4px;border-bottom:1px solid #e5e7eb;cursor:pointer}
.card:active{background:#fff7e6}
.card-top{display:flex;align-items:center;gap:8px}
.card-icon{width:42px;display:flex;justify-content:center}
.card-mid{flex:1;text-align:center;min-width:0;padding-right:42px}
.plate{font-size:28px;font-weight:700;letter-spacing:.5px;color:#111827}
.token{font-size:14px;color:#6b7280;margin-top:2px}
.row{display:flex;justify-content:space-between;align-items:center;font-size:16px;color:#4b5563;padding:9px 0}
.row b{font-weight:500;color:#111827}
.empty{text-align:center;color:#6b7280;padding:28px;margin:0}
.rep-head{display:flex;justify-content:space-between;align-items:center;padding:16px;background:#fff;border-bottom:1px solid #e5e7eb}
.rep-title{font-size:20px;font-weight:700;color:#111827}
.rep-date{font-size:14px;color:#6b7280;margin-top:2px}
.rep-total{text-align:right;font-size:14px;color:#6b7280}
.rep-total b{display:block;font-size:30px;color:${NAVY}}
#shell #pdf-btn{display:block;width:calc(100% - 32px);margin:14px 16px;height:50px;border:0;border-radius:4px;background:${NAVY};color:#fff;font-size:17px;font-weight:700;box-shadow:0 2px 6px rgba(0,0,0,.25)}
.rep-row{display:grid;grid-template-columns:34px 1fr auto;gap:8px;align-items:center;background:#fff;padding:11px 16px;border-bottom:1px solid #e5e7eb}
.rep-no{color:#9ca3af;font-size:14px}
.rep-plate{font-size:19px;font-weight:700;color:#111827}
.rep-tok{font-size:12px;color:#6b7280}
.rep-time{font-size:15px;color:#111827}
#tabs{display:grid;grid-template-columns:repeat(3,1fr);background:#fff;border-top:1px solid #e5e7eb;padding-bottom:env(safe-area-inset-bottom,0px)}
#shell #tabs button{border:0;background:#fff;height:58px;font-size:16px;font-weight:600;color:#1f2937;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px}
#shell #tabs button.active{background:${ORANGE};color:#fff}
#toast{position:absolute;left:50%;bottom:76px;transform:translateX(-50%);background:rgba(17,24,39,.92);color:#fff;padding:11px 18px;border-radius:22px;font-size:15px;max-width:90%;text-align:center;opacity:0;pointer-events:none;transition:opacity .2s;z-index:6}
#toast.show{opacity:1}
#modal{position:absolute;inset:0;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;z-index:10;padding:24px}
.modal-box{background:#fff;border-radius:12px;width:100%;max-width:340px;padding:22px 20px 16px;text-align:center}
.modal-title{font-size:18px;font-weight:700;color:#111827}
#modal-plate{font-size:30px;font-weight:800;color:#111827;margin:12px 0 2px;letter-spacing:.5px}
#modal-token{font-size:13px;color:#6b7280;margin-bottom:18px}
.modal-actions{display:grid;grid-template-columns:1fr 1fr;gap:12px}
#shell .modal-actions button{height:48px;border-radius:6px;font-size:16px;font-weight:700;border:1.5px solid ${NAVY};background:#fff;color:${NAVY}}
#shell .modal-actions button.ok{background:${NAVY};color:#fff}
`;
document.head.append(styleEl);
document.title = `${SITE_NAME} Entry`;
const themeMeta = document.querySelector('meta[name="theme-color"]');
if (themeMeta) themeMeta.setAttribute('content', NAVY);

document.body.replaceChildren();
const shell = document.createElement('div');
shell.id = 'shell';
shell.innerHTML = `
  <header id="topbar"><div class="logo">${PIN_SVG}<span>${SITE_NAME}</span></div></header>
  <main id="pages">
    <section id="page-entry">
      <input id="vehicle" type="text" placeholder="Enter Vehicle Number" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="14">
      <div id="suggest" hidden></div>
      <button id="submit" type="button">SUBMIT</button>
      <div id="ver">v11</div>
    </section>
    <section id="page-exit" hidden>
      <div id="search-row">
        <div id="search-box">
          <span style="display:flex">${SEARCH_SVG}</span>
          <input id="search" type="text" placeholder="Search e.g. 1234" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false">
          <button id="search-clear" type="button">\u2715</button>
        </div>
      </div>
      <div id="entries-title"></div>
      <div id="entries-hint">Tap a vehicle to reprint</div>
      <div id="entries-list"></div>
    </section>
    <section id="page-report" hidden>
      <div class="rep-head">
        <div><div class="rep-title">Today Report</div><div class="rep-date" id="rep-date"></div></div>
        <div class="rep-total">Total<b id="rep-total">0</b></div>
      </div>
      <button id="pdf-btn" type="button">Download PDF</button>
      <div id="rep-list"></div>
    </section>
  </main>
  <nav id="tabs">
    <button id="tab-exit" type="button">${EXIT_SVG}<span>Exit</span></button>
    <button id="tab-entry" type="button" class="active">${ENTRY_SVG}<span>Entry</span></button>
    <button id="tab-report" type="button">${REPORT_SVG}<span>Reports</span></button>
  </nav>
  <div id="toast"></div>
  <div id="modal" hidden>
    <div class="modal-box">
      <div class="modal-title">Reprint this ticket?</div>
      <div id="modal-plate"></div>
      <div id="modal-token"></div>
      <div class="modal-actions">
        <button id="modal-cancel" type="button">Cancel</button>
        <button id="modal-ok" type="button" class="ok">Confirm</button>
      </div>
    </div>
  </div>`;
document.body.append(shell);

const vehicleInput = $('vehicle');
const submitBtn = $('submit');
const suggestBox = $('suggest');
const searchInput = $('search');
const entriesTitle = $('entries-title');
const entriesList = $('entries-list');
const toastEl = $('toast');

let toastTimer = null;
function toast(message, ms = 3000) {
  toastEl.textContent = message;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms);
}

function normalizePlate(value) {
  return String(value).trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

// ---- Tabs ----
function showPage(name) {
  ['entry', 'exit', 'report'].forEach(n => {
    $('page-' + n).hidden = n !== name;
    $('tab-' + n).classList.toggle('active', n === name);
  });
  $('pages').scrollTop = 0;
  if (name === 'entry') vehicleInput.focus();
  if (name === 'exit') renderEntries();
  if (name === 'report') renderReport();
}

$('tab-entry').addEventListener('click', () => showPage('entry'));
$('tab-exit').addEventListener('click', () => showPage('exit'));
$('tab-report').addEventListener('click', () => showPage('report'));

// ---- Suggestions (last 4 digit type panna previous vehicle varum) ----
function updateSuggestions() {
  const q = normalizePlate(vehicleInput.value);
  suggestBox.replaceChildren();
  if (q.length < 3) {
    suggestBox.hidden = true;
    return;
  }
  const plates = loadPlates();
  const ends = plates.filter(p => p.endsWith(q));
  const inc = plates.filter(p => !p.endsWith(q) && p.includes(q));
  const list = [...ends, ...inc].filter(p => p !== q).slice(0, 6);
  if (!list.length) {
    suggestBox.hidden = true;
    return;
  }
  list.forEach(plate => {
    const b = document.createElement('button');
    b.type = 'button';
    const name = document.createElement('span');
    name.textContent = plate;
    const tag = document.createElement('small');
    tag.textContent = 'tap to select';
    b.append(name, tag);
    b.addEventListener('click', () => {
      vehicleInput.value = plate;
      suggestBox.hidden = true;
      vehicleInput.focus();
    });
    suggestBox.append(b);
  });
  suggestBox.hidden = false;
}
vehicleInput.addEventListener('input', updateSuggestions);

// ---- Exit page (list) ----
function makeRow(label, valueEl) {
  const row = document.createElement('div');
  row.className = 'row';
  const l = document.createElement('span');
  l.textContent = label;
  row.append(l, valueEl);
  return row;
}

let modalEntry = null;
function openModal(entry) {
  modalEntry = entry;
  $('modal-plate').textContent = entry.vehicle;
  $('modal-token').textContent = `Token : ${entry.ticket}`;
  $('modal').hidden = false;
}
function closeModal() {
  $('modal').hidden = true;
  modalEntry = null;
}
$('modal-cancel').addEventListener('click', closeModal);
$('modal').addEventListener('click', e => {
  if (e.target === $('modal')) closeModal();
});
$('modal-ok').addEventListener('click', () => {
  const entry = modalEntry;
  closeModal();
  if (entry) reprint(entry);
});

function renderEntries() {
  const q = normalizePlate(searchInput.value);
  const all = loadEntries();
  const list = q ? all.filter(e => e.vehicle.includes(q) || String(e.ticket).includes(q)) : all;
  entriesTitle.textContent = q
    ? `Found ${list.length} of ${all.length} (24 hrs)`
    : `Today entries (24 hrs): ${all.length}`;
  entriesList.replaceChildren();

  if (!list.length) {
    const none = document.createElement('p');
    none.className = 'empty';
    none.textContent = 'No data found';
    entriesList.append(none);
    return;
  }

  list.forEach(entry => {
    const card = document.createElement('div');
    card.className = 'card';
    card.addEventListener('click', () => openModal(entry));

    const top = document.createElement('div');
    top.className = 'card-top';
    const icon = document.createElement('div');
    icon.className = 'card-icon';
    icon.innerHTML = TRUCK_SVG;
    const mid = document.createElement('div');
    mid.className = 'card-mid';
    const plate = document.createElement('div');
    plate.className = 'plate';
    plate.textContent = entry.vehicle;
    const token = document.createElement('div');
    token.className = 'token';
    token.textContent = `Token : ${entry.ticket}`;
    mid.append(plate, token);
    top.append(icon, mid);

    const t = document.createElement('b');
    t.textContent = timeAmPm(entry.ts);
    const dur = document.createElement('b');
    dur.className = 'entry-duration';
    dur.dataset.ts = String(entry.ts);
    dur.textContent = durationText(entry.ts);

    card.append(top, makeRow(`Entry: ${dateOnly(entry.ts)}`, t), makeRow('Duration', dur));
    entriesList.append(card);
  });
}

function tickDurations() {
  if ($('page-exit').hidden) return;
  entriesList.querySelectorAll('.entry-duration').forEach(el => {
    el.textContent = durationText(Number(el.dataset.ts));
  });
}

['input', 'keyup', 'change', 'search'].forEach(ev => searchInput.addEventListener(ev, renderEntries));
$('search-clear').addEventListener('click', () => {
  searchInput.value = '';
  renderEntries();
  searchInput.focus();
});
setInterval(tickDurations, 1000);
setInterval(() => { if (!$('page-exit').hidden) renderEntries(); }, 10 * 60 * 1000);

async function reprint(entry) {
  try {
    if (await connectPrinter()) {
      await directPrint(entry.ticket, entry.vehicle, dateTime(new Date(entry.ts)));
      toast('Reprint done');
    } else {
      toast('2: Print service is not connected', 6000);
    }
  } catch (error) {
    toast('Error: ' + error.message, 6000);
  }
}

// ---- Reports page ----
function renderReport() {
  const list = todaysEntries();
  $('rep-date').textContent = dateOnly(Date.now());
  $('rep-total').textContent = String(list.length);
  const box = $('rep-list');
  box.replaceChildren();
  if (!list.length) {
    const none = document.createElement('p');
    none.className = 'empty';
    none.textContent = 'No data found';
    box.append(none);
    return;
  }
  const total = list.length;
  list.forEach((e, i) => {
    const row = document.createElement('div');
    row.className = 'rep-row';
    const no = document.createElement('div');
    no.className = 'rep-no';
    no.textContent = String(total - i);
    const mid = document.createElement('div');
    const plate = document.createElement('div');
    plate.className = 'rep-plate';
    plate.textContent = e.vehicle;
    const tok = document.createElement('div');
    tok.className = 'rep-tok';
    tok.textContent = e.ticket;
    mid.append(plate, tok);
    const time = document.createElement('div');
    time.className = 'rep-time';
    time.textContent = timeAmPm(e.ts);
    row.append(no, mid, time);
    box.append(row);
  });
}

$('pdf-btn').addEventListener('click', () => {
  try {
    downloadPdf();
    toast('PDF downloaded');
  } catch (error) {
    toast('PDF error: ' + error.message, 6000);
  }
});

// ---------------------------------------------------------------------
//  Submit & Print
// ---------------------------------------------------------------------
let busy = false;

async function makeReceipt() {
  const vehicle = normalizePlate(vehicleInput.value);
  if (!vehicle) {
    toast('Enter Vehicle number');
    vehicleInput.focus();
    return;
  }
  if (busy) return;
  busy = true;
  submitBtn.disabled = true;

  try {
    const now = new Date();
    const t = peekTicket(now);
    const time = dateTime(now);

    if (await connectPrinter()) {
      await directPrint(t.ticket, vehicle, time);
      commitTicket(t);
      saveEntry({ ticket: t.ticket, vehicle, time, ts: now.getTime() });
      rememberPlate(vehicle);
      vehicleInput.value = '';
      suggestBox.hidden = true;
      toast('Printing...');
      vehicleInput.focus();
    } else {
      toast('2: Print service is not connected', 6000);
    }
  } catch (error) {
    toast('Error: ' + error.message, 6000);
  } finally {
    busy = false;
    submitBtn.disabled = false;
  }
}

submitBtn.addEventListener('click', makeReceipt);
vehicleInput.addEventListener('keydown', event => {
  if (event.key === 'Enter') makeReceipt();
});
vehicleInput.focus();

// Register the PWA service worker (required for Chrome installation).
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' })
      .catch((error) => console.error('Service worker registration failed:', error));
  });
}

// Receipt font (DejaVu Sans Mono, ASCII mattum) - idha thodavendaam
const MONO_FONT_B64 = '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';
