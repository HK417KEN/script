// ==UserScript==
// @name        BiliVideoCustom
// @namespace   Violentmonkey Scripts
// @icon
// @version     1.0.0
//
// @match       *://www.bilibili.com/video/BV*
// @grant       none
//
// @author      Ken
// @description Skip video login on Bilibili
// ==/UserScript==

class Emitter extends EventTarget {
    constructor(type) {
        super()
        this.type = type
    }

    emit(detail) {
        return this.dispatchEvent(new CustomEvent(this.type, { detail, cancelable: true }))
    }

    Listener(fn) {
        return this.addEventListener(this.type, fn)
    }
}

class BiliCheckVideoIsChanged {

    wrapSelector = '.bpx-player-video-wrap'
    videoSelector = '.bpx-player-video-wrap > video'

    currentVideo = null
    lastSrc = ''

    wrapObserver = null
    videoObserver = null

    constructor(emitter) {
        this.emitter = emitter
        this.init()
    }

    init(emitter = null) {
        if (emitter) {
            this.emitter = emitter
        }

        this.videoObserver = new MutationObserver((mutations) => {
            for (const m of mutations) {
                if (m.attributeName === 'src') {
                    this.onSrcChange(m.target.src)
                }
            }
        })

        this.wrapObserver = new MutationObserver(() => {
            const v = document.querySelector(this.videoSelector)
            if (v && v !== this.currentVideo) {
                this.currentVideo = v
                this.videoObserver.disconnect()
                this.videoObserver.observe(v, {
                    attributes: true,
                    attributeFilter: ['src'],
                })
                if (v.src) this.onSrcChange(v.src)
            }
        })

        if (!this.attach()) {
            const timer = setInterval(() => {
                if (this.attach()) clearInterval(timer)
            }, 1000)
        }
    }

    attach() {
        const wrap = document.querySelector(this.wrapSelector)
        if (!wrap) {
            return false
        }

        this.wrapObserver.observe(wrap, { childList: true })
        const v = document.querySelector(this.videoSelector)
        if (v) {
            this.currentVideo = v
            this.videoObserver.observe(v, { attributes: true, attributeFilter: ['src'] })
            if (v.src) this.onSrcChange(v.src)
        }
        return true
    }

    onSrcChange(src) {
        if (!src || src === this.lastSrc) {
            return
        }
        this.lastSrc = src
        this.emitter.emit({ src })
    }
}

class BiliVideoCustomSettings {
    initOnlyOnceLocalStorageId = 'bili_video_custom_settings_is_init'
    settingsKey = 'bpx_player_profile'
    settingsValue = '{"lastUnlogintrialView":0,"lastUid":0,"aiAnimationInfo":"[]","aiPromptToastInfo":"[]","media":{"quality":0,"volume":1,"nonzeroVol":1,"hideBlackGap":true,"dolbyAudio":false,"audioQuality":null,"autoplay":false,"handoff":2,"seniorTip":true,"opEd":true,"loudnessSwitch":0,"listLoop":false,"loop":false},"dmSend":{"upDm":false,"dmChecked":true},"blockList":[],"dmSetting":{"status":true,"dmSwitch":false,"aiSwitch":true,"aiLevel":3,"preventshade":false,"dmask":false,"typeScroll":true,"typeTopBottom":true,"typeColor":true,"typeSpecial":true,"opacity":0.1,"dmarea":10,"speedplus":1.6,"fontsize":0.5,"fullscreensync":true,"speedsync":false,"fontfamily":"SimHei, \'Microsoft JhengHei\'","bold":true,"fontborder":0,"seniorModeSwitch":0,"dmdensity":2},"basEditorData":{},"audioEffect":null,"boceTimes":[],"interaction":{"rookieGuide":null,"showedDialog":false},"iswide":false,"widesave":null,"subtitle":{"fade":false,"scale":true,"fontsize":1,"opacityNew":0.87,"bilingual":false,"color":"16777215","shadow":"0","position":"bottom-center"},"translation":{"showBubbleTypes":[]},"progress":{"precisionGuide":null,"pbpstate":true,"pinstate":false},"panorama":true,"ksInfo":{"ts":0,"kss":null},"householdBroadToastShowDate":null,"exp":{}}'

    timeoutId = 0
    timeoutMS = 200

    settingsTimeoutId = 0
    settingsTimeoutMS = 1000

    elInitTriggerSelector = '.bpx-player-ctrl-btn.bpx-player-ctrl-full'

    video = null

    initOnlyOnce() {
        let loopInitSetSettings = () => {
            this.timeoutId = setTimeout(() => {
                this.stopVideoAutoPlay()
                let elInitTrigger = document.querySelector(this.elInitTriggerSelector)
                if (elInitTrigger) {
                    this.timeoutId = 0

                    this.settingsTimeoutId = setTimeout(() => {
                        localStorage.setItem(this.settingsKey, this.settingsValue)
                        localStorage.setItem(this.initOnlyOnceLocalStorageId, 'true')
                        location.reload()
                    }, this.settingsTimeoutMS)
                } else {
                    loopInitSetSettings()
                }
            }, this.timeoutMS)
        }

        let isInit = localStorage.getItem(this.initOnlyOnceLocalStorageId)
        if (isInit !== 'true') {
            this.stopVideoAutoPlay()
            localStorage.setItem(this.settingsKey, this.settingsValue)
            localStorage.setItem('recommend_auto_play', 'close')
            loopInitSetSettings()
        }
    }

    stopVideoAutoPlay() {
        if (!this.video) {
            this.video = document.querySelector('video')
        }
        this.video.pause()
        this.video.removeAttribute('preload')
    }
}


class BiliVideoSkipLogin {

    elCloseToastTargetSelector = '.bpx-player-toast-auto .bpx-player-toast-cancel'
    closeFirstVideoToastTimeoutId = 0
    closeFirstVideoToastTimeoutMS = 200

    elLoopCloseTargetSelector = '.bpx-player-ctrl-btn.bpx-player-ctrl-wide'
    elWidePlayerSelector = '.bpx-player-ctrl-btn.bpx-player-ctrl-wide'
    widePlayerOnPlayerLoadedTimeoutId = 0
    widePlayerOnPlayerLoadedTimeoutMS = 200

    elLoopCloseTriggerSelector = '.bili-mini-login-right-wp'
    elLoopCloseTargetSelector = '.bili-mini-content-wp .bili-mini-close-icon'
    el2LoopCloseTriggerSelector = '.bili-mini-mask'
    el2LoopCloseTargetSelector = '.bili-mini-mask .bili-mini-close-icon'
    elFullScreenSelector = '.bpx-player-ctrl-btn.bpx-player-ctrl-full'
    loopCloseTimeoutId = 0
    loopCloseTimeoutMS = 200

    removeCommentsLoginTipRunTimes = 3
    removeCommentsLoginTipRunCounts = 0

    elLoopRemoveCommentsLoginTipTriggerSelector = 'bili-comments:nth-child(1)'
    elLoopRemoveCommentsLoginTipTargetSelector = '#limit-mask'
    removeCommentsLoginTipTimeoutId = 0
    removeCommentsLoginTipTimeoutMS = 1000

    emitter = null

    constructor(emitter = null) {
        if (emitter) {
            this.emitter = emitter
        }
    }

    init(emitter = null) {
        if (emitter) {
            this.emitter = emitter
        }

        this.loopClose()
        this.widePlayerOnPlayerLoaded()

        this.closeFirstVideoToast()
        this.removeCommentsLoginTip()

        if (this.emitter) {
            this.emitter.Listener(() => {
                this.closeFirstVideoToast()
                this.removeCommentsLoginTipRunCounts = this.removeCommentsLoginTipRunTimes
                this.removeCommentsLoginTip()
            })
        }

    }

    loopClose() {
        this.loopCloseTimeoutId = setTimeout(() => {
            let elLoopCloseTrigger = document.querySelector(this.elLoopCloseTriggerSelector)
            let el2LoopCloseTrigger = document.querySelector(this.el2LoopCloseTriggerSelector)
            if (elLoopCloseTrigger || el2LoopCloseTrigger) {
                let elTarget = elLoopCloseTrigger ? document.querySelector(this.elLoopCloseTargetSelector) : document.querySelector(this.el2LoopCloseTargetSelector)
                elTarget.click()
                let elFullScreen = document.querySelector(this.elFullScreenSelector)
                if (elFullScreen) {
                    elFullScreen.dispatchEvent((new Event('click', { bubbles: true })))
                }
            }
            this.loopClose()
        }, this.loopCloseTimeoutMS)
    }

    widePlayerOnPlayerLoaded() {
        this.widePlayerOnPlayerLoadedTimeoutId = setTimeout(() => {
            let elWidePlayer = document.querySelector(this.elWidePlayerSelector)
            if (elWidePlayer) {
                elWidePlayer.click()
            } else {
                this.widePlayerOnPlayerLoaded()
            }
        }, this.widePlayerOnPlayerLoadedTimeoutMS)
    }

    removeCommentsLoginTip() {
        this.removeCommentsLoginTipTimeoutId = setTimeout(() => {
            let elCloseToastTarget = document.querySelector(this.elLoopRemoveCommentsLoginTipTriggerSelector)
            if (elCloseToastTarget) {
                let elLoopRemoveCommentsLoginTipTarget = elCloseToastTarget.shadowRoot.querySelector(this.elLoopRemoveCommentsLoginTipTargetSelector)
                if (elLoopRemoveCommentsLoginTipTarget) {
                    elLoopRemoveCommentsLoginTipTarget.style.setProperty('display', 'none')
                    this.removeCommentsLoginTipRunCounts -= 1
                    if (this.removeCommentsLoginTipRunCounts > 0) {
                        this.removeCommentsLoginTip()
                    }
                } else {
                    this.removeCommentsLoginTip()
                }
            } else {
                this.removeCommentsLoginTip()
            }
        }, this.removeCommentsLoginTipTimeoutMS)
    }

    closeFirstVideoToast() {
        this.closeFirstVideoToastTimeoutId = setTimeout(() => {
            let elCloseToastTarget = document.querySelector(this.elCloseToastTargetSelector)
            if (elCloseToastTarget) {
                elCloseToastTarget.click()
            } else {
                this.closeFirstVideoToast()
            }
        }, this.closeFirstVideoToastTimeoutMS)
    }
}


class BiliVideoOneClickFullscreenAndPlay {
    elInitTriggerSelector = '.bpx-player-ctrl-btn.bpx-player-ctrl-full'
    elClickTriggerSelector = '#mirror-vdcon'
    elFullScreenSelector = '.bpx-player-ctrl-btn.bpx-player-ctrl-full'
    timeoutId = 0
    timeoutMS = 200
    loopInit() {
        this.timeoutId = setTimeout(() => {
            let elInitTrigger = document.querySelector(this.elInitTriggerSelector)
            if (elInitTrigger) {

                this.timeoutId = 0

                let elClickTrigger = document.querySelector(this.elClickTriggerSelector)
                if (elClickTrigger) {
                    elClickTrigger.addEventListener('click', e => {

                        if (e.target !== e.currentTarget) {
                            return
                        }

                        let elFullScreen = document.querySelector(this.elFullScreenSelector)
                        if (elFullScreen) {
                            elFullScreen.dispatchEvent((new Event('click', { bubbles: true })))
                        }
                    })

                }
            } else {
                this.loopInit()
            }
        }, this.timeoutMS)
    }
}



setTimeout(() => { window.scrollTo(0, 15) }, 50)


window.BiliCheckVideoIsChangedEmitter = new Emitter('BiliCheckVideoIsChanged')
window.BiliCheckVideoIsChanged = new BiliCheckVideoIsChanged(window.BiliCheckVideoIsChangedEmitter)


window.BiliVideoCustomSettings = new BiliVideoCustomSettings
window.BiliVideoCustomSettings.initOnlyOnce()

window.BiliVideoSkipLogin = new BiliVideoSkipLogin(window.BiliCheckVideoIsChangedEmitter)
window.BiliVideoSkipLogin.init()

window.BiliVideoOneClickFullscreenAndPlay = new BiliVideoOneClickFullscreenAndPlay
window.BiliVideoOneClickFullscreenAndPlay.loopInit()

